import {
  Component,
  Input,
  Output,
  EventEmitter,
  ViewChild,
  OnInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  NgModule,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import {
  DxPopupModule,
  DxDataGridModule,
  DxDataGridComponent,
  DxButtonModule,
  DxTooltipModule,
} from 'devextreme-angular';
import jsPDF from 'jspdf';
import { exportDataGrid as exportDataGridToXLSX } from 'devextreme/excel_exporter';
import { exportDataGrid as exportDataGridToPdf } from 'devextreme/pdf_exporter';
import { Workbook } from 'exceljs';
import { saveAs } from 'file-saver-es';
import { ThemeService } from 'src/app/services';

export interface SummaryColumnConfig {
  column: string;
  summaryType?: 'sum' | 'count' | 'avg' | 'min' | 'max';
  valueFormat?: string;
  displayFormat?: string;
}

@Component({
    selector: 'app-popup-datagrid',
    templateUrl: './popup-datagrid.component.html',
    styleUrls: ['./popup-datagrid.component.scss'],
    standalone: false
})
export class PopupDatagridComponent implements OnInit, OnChanges, OnDestroy {
  @ViewChild('dataGrid', { static: false }) dataGrid!: DxDataGridComponent;

  @Input() visible: boolean = false;
  @Output() visibleChange = new EventEmitter<boolean>();

  @Input() title: string = 'Data Details';
  @Input() dataSource: any[] = [];
  @Input() isLoading: boolean = false;
  @Input() exportFileName: string = 'ExportedData';
  @Input() width: string | number = '94vw';
  @Input() height: string | number = '88vh';

  /** Optional filter value for dx-data-grid, e.g. [['Submission Type', '=', 'Initial Submission']] */
  @Input() filterValue: any = null;

  /** Optional custom columns list. If omitted, columns are auto-detected with formatting. */
  @Input() columns?: any[];

  /** Optional custom summary configs. If omitted, numeric columns are automatically summarized. */
  @Input() summaryColumns?: SummaryColumnConfig[];

  //** Optional list of column names to explicitly exclude from summaries (facilityid, days, etc. are always excluded by default) */
  @Input() excludeSummaryColumns: string[] = [
    'facilityid',
    'facility_id',
    'facility id',
    'days',
    'day',
    'aging_days',
    'ageing_days',
    'tat_days',
  ];

  @Output() closed = new EventEmitter<void>();

  // Theme state
  isDark: boolean = false;
  private themeSub?: Subscription;

  // Toolbar button toggle states (Default false so header filter & filter row toggle on click)
  isFilterVisible: boolean = false;
  isSummaryVisible: boolean = false;
  isFullScreen: boolean = false;

  // Processed data, auto-calculated columns and summaries
  normalizedDataSource: any[] = [];
  computedColumns: any[] = [];
  computedSummaryItems: any[] = [];

  pageSizes = [10, 20, 50, 100];
  skeletonRows = Array(12).fill(0);

  constructor(public themeService: ThemeService) {}

  ngOnInit(): void {
    this.themeSub = this.themeService.isDark.subscribe((dark: boolean) => {
      this.isDark = dark;
    });
  }

  ngOnDestroy(): void {
    this.themeSub?.unsubscribe();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible'] && this.visible) {
      this.isSummaryVisible = false;
    }

    if (
      changes['dataSource'] ||
      changes['columns'] ||
      changes['summaryColumns'] ||
      changes['excludeSummaryColumns']
    ) {
      this.buildGridConfiguration();
    }

    if (changes['filterValue'] && this.dataGrid && this.dataGrid.instance) {
      if (this.filterValue) {
        this.dataGrid.instance.filter(this.filterValue);
      } else {
        this.dataGrid.instance.clearFilter();
      }
    }
  }

  onContentReady(e: any) {
    if (this.filterValue && e.component) {
      const current = e.component.getCombinedFilter();
      if (!current) {
        e.component.filter(this.filterValue);
      }
    }
  }

  buildGridConfiguration() {
    if (
      !this.dataSource ||
      !Array.isArray(this.dataSource) ||
      this.dataSource.length === 0
    ) {
      this.normalizedDataSource = [];
      this.computedColumns = this.columns || [];
      this.computedSummaryItems = (this.summaryColumns || []).filter(
        (cfg) => cfg && cfg.column && !this.isExcludedSummaryColumn(cfg.column),
      );
      return;
    }

    // 1. Normalize data (parse numeric strings only for fully numeric columns)
    this.normalizedDataSource = this.normalizeData(this.dataSource);

    // 2. Build or use columns (enforce max width of 180 and preserve exact field name)
    if (this.columns && this.columns.length > 0) {
      this.computedColumns = this.columns.map((col) => {
        if (typeof col === 'string') {
          return {
            dataField: col,
            caption: col,
            maxWidth: 180,
            allowSorting: true,
            allowFiltering: true,
          };
        }
        return {
          maxWidth: 180,
          ...col,
          caption: col.caption !== undefined ? col.caption : col.dataField,
        };
      });
    } else {
      this.computedColumns = this.generateColumnsFromData(
        this.normalizedDataSource,
      );
    }

    // 3. Build or use summary items (strictly fully numeric columns only)
    let rawSummaries: any[] = [];
    if (this.summaryColumns && this.summaryColumns.length > 0) {
      rawSummaries = this.summaryColumns
        .filter(
          (cfg) =>
            cfg &&
            cfg.column &&
            this.isFullyNumericColumn(this.normalizedDataSource, cfg.column),
        )
        .map((cfg) => ({
          column: cfg.column,
          summaryType: cfg.summaryType || 'sum',
          valueFormat: cfg.valueFormat || '#,##0.00',
          displayFormat: cfg.displayFormat || 'Total: {0}',
        }));
    } else {
      rawSummaries = this.autoDetectSummaryItems(
        this.normalizedDataSource,
        this.computedColumns,
      );
    }

    // Exclude facilityid and any configured excluded summary columns
    this.computedSummaryItems = rawSummaries.filter(
      (item) =>
        item && item.column && !this.isExcludedSummaryColumn(item.column),
    );
  }

  private normalizeData(data: any[]): any[] {
    if (!data || data.length === 0) return [];
    const firstRow = data[0];
    const keys = Object.keys(firstRow);

    const numericKeys = keys.filter((key) => {
      return this.isFullyNumericColumn(data, key);
    });

    if (numericKeys.length === 0) {
      return [...data];
    }

    return data.map((row) => {
      const copy = { ...row };
      numericKeys.forEach((key) => {
        const val = copy[key];
        if (val !== null && val !== undefined && val !== '') {
          if (typeof val === 'string') {
            const cleaned = val.replace(/,/g, '').replace(/^\$/, '').trim();
            const num = Number(cleaned);
            if (!isNaN(num) && isFinite(num)) {
              copy[key] = num;
            }
          }
        }
      });
      return copy;
    });
  }

  /** Checks if a column name corresponds to days, IDs, codes, dates, rates, or any other non-summable column */
  isExcludedSummaryColumn(field: any): boolean {
    if (!field) return true;
    const str = String(field).trim().toLowerCase();
    const clean = str.replace(/[\s_-]/g, '');

    // 1. Check optional custom excluded summary columns if provided
    if (
      this.excludeSummaryColumns &&
      Array.isArray(this.excludeSummaryColumns)
    ) {
      const matchCustom = this.excludeSummaryColumns.some((exc) => {
        if (!exc) return false;
        const cleanExc = String(exc)
          .trim()
          .toLowerCase()
          .replace(/[\s_-]/g, '');
        return cleanExc === clean || cleanExc === str;
      });
      if (matchCustom) return true;
    }

    // 2. Specific facility identifiers
    if (
      clean === 'facilityid' ||
      clean === 'facility' ||
      clean === 'facid' ||
      clean === 'facilitycode' ||
      clean === 'facilityno'
    ) {
      return true;
    }

    // 3. Days, Age, and Turnaround Time (TAT) columns
    if (
      clean === 'days' ||
      clean === 'day' ||
      clean.endsWith('days') ||
      clean.endsWith('day') ||
      clean.startsWith('day') ||
      clean.startsWith('days') ||
      clean === 'age' ||
      clean === 'aging' ||
      clean === 'ageing' ||
      clean.endsWith('age') ||
      clean.endsWith('aging') ||
      clean.endsWith('ageing') ||
      clean === 'tat' ||
      clean.endsWith('tat') ||
      clean.includes('turnaround')
    ) {
      // If it's a day count / age / tat, do not sum unless explicitly an amount (e.g. DayAmount)
      const isExplicitAmount =
        clean.includes('amount') ||
        clean.includes('amt') ||
        clean.includes('price') ||
        clean.includes('cost') ||
        clean.includes('share') ||
        clean.includes('paid') ||
        clean.includes('balance');
      if (!isExplicitAmount) {
        return true;
      }
    }

    // 4. Rates, Percentages, and Ratios (Summing rates or percentages is statistically invalid)
    if (
      clean.includes('percent') ||
      clean.includes('percentage') ||
      clean.endsWith('pct') ||
      clean.endsWith('rate') ||
      clean === 'rate' ||
      clean.includes('ratio') ||
      clean.includes('margin')
    ) {
      return true;
    }

    // 5. Levels, Tiers, Scores, Ranks, Priorities, Sequences
    if (
      clean.includes('level') ||
      clean.includes('tier') ||
      clean.includes('rank') ||
      clean.includes('score') ||
      clean.includes('priority') ||
      clean.includes('sequence') ||
      clean.includes('seq') ||
      clean.includes('version') ||
      clean.includes('order')
    ) {
      return true;
    }

    // 6. Dates, Calendar & Time units (Year, Month, Week, Quarter, Period, Hour, Minute)
    const timeKeys = [
      'year',
      'month',
      'week',
      'quarter',
      'period',
      'date',
      'time',
      'hour',
      'minute',
      'second',
      'yr',
      'mo',
      'wk',
      'qtr',
    ];
    if (
      timeKeys.some(
        (t) =>
          clean === t ||
          str === t ||
          clean.endsWith(t) ||
          clean.startsWith(t),
      )
    ) {
      const isExplicitAmount =
        clean.includes('amount') ||
        clean.includes('amt') ||
        clean.includes('price') ||
        clean.includes('cost');
      if (!isExplicitAmount) {
        return true;
      }
    }

    // 7. Generic Identifiers, Codes, Keys, Indexes, Numbers
    const idKeys = [
      'id',
      'code',
      'sn',
      'srno',
      'sno',
      'index',
      'key',
      'no',
      'num',
      'number',
      'mrn',
      'cpt',
      'icd',
      'hcpcs',
      'drg',
      'ndc',
      'npi',
      'dea',
      'phone',
      'mobile',
      'fax',
      'contact',
      'telephone',
      'zip',
      'zipcode',
      'postal',
      'pincode',
      'pin',
    ];
    if (
      idKeys.some(
        (k) =>
          clean === k ||
          str === k ||
          str.endsWith(`_${k}`) ||
          str.endsWith(`-${k}`) ||
          clean.endsWith(k),
      )
    ) {
      // Allow counts/amounts if they end with 'count' or 'amount' (e.g. 'claimcount', 'totalcount')
      const isExplicitCountOrAmount =
        clean.endsWith('count') ||
        clean.endsWith('amount') ||
        clean.endsWith('amt') ||
        clean.endsWith('qty') ||
        clean.endsWith('quantity');
      if (!isExplicitCountOrAmount) {
        return true;
      }
    }

    return false;
  }

  private generateColumnsFromData(data: any[]): any[] {
    const firstRow = data[0];
    if (!firstRow) return [];

    const keys = Object.keys(firstRow);
    return keys.map((key) => {
      const isNumber = this.isFullyNumericColumn(data, key);
      const sampleVal = this.getNonEmptyValue(data, key);
      const isDate =
        !isNumber &&
        (sampleVal instanceof Date ||
          (typeof sampleVal === 'string' &&
            /^\d{4}-\d{2}-\d{2}/.test(sampleVal)));

      const col: any = {
        dataField: key,
        caption: key,
        allowSorting: true,
        allowFiltering: true,
        maxWidth: 180,
      };

      if (isNumber) {
        col.dataType = 'number';
        col.alignment = 'right';
        const hasDecimals = data.slice(0, 50).some((row) => {
          const val = Number(
            String(row[key] ?? '')
              .replace(/,/g, '')
              .replace(/^\$/, '')
              .trim(),
          );
          return !isNaN(val) && val % 1 !== 0;
        });
        col.format = hasDecimals ? '#,##0.00' : '#,##0';
      } else if (isDate) {
        col.dataType = 'date';
        col.alignment = 'center';
      } else {
        col.dataType = 'string';
        col.alignment = 'left';
      }

      return col;
    });
  }

  private getNonEmptyValue(data: any[], key: string): any {
    for (let i = 0; i < Math.min(data.length, 30); i++) {
      const val = data[i][key];
      if (val !== null && val !== undefined && val !== '') {
        return val;
      }
    }
    return null;
  }

  private autoDetectSummaryItems(data: any[], columns: any[]): any[] {
    const summaries: any[] = [];

    columns.forEach((col) => {
      const field = col.dataField || col;
      if (!field || this.isExcludedSummaryColumn(field)) {
        return;
      }

      // Strictly include ONLY fully numeric columns
      if (this.isFullyNumericColumn(data, field)) {
        summaries.push({
          column: field,
          summaryType: 'sum',
          valueFormat: col.format || '#,##0.00',
          displayFormat: 'Total: {0}',
        });
      }
    });

    return summaries;
  }

  isFullyNumericColumn(data: any[], key: string): boolean {
    if (!data || data.length === 0 || !key) return false;
    if (this.isExcludedSummaryColumn(key)) return false;

    let validNumericCount = 0;

    for (let i = 0; i < data.length; i++) {
      const val = data[i][key];
      // Skip null, undefined, empty string
      if (val === null || val === undefined) continue;
      if (typeof val === 'string' && val.trim() === '') continue;

      if (!this.isValidNumericValue(val)) {
        return false;
      }
      validNumericCount++;
    }

    return validNumericCount > 0;
  }

  private isValidNumericValue(val: any): boolean {
    if (val === null || val === undefined) return false;
    if (typeof val === 'boolean') return false;
    if (val instanceof Date) return false;
    if (typeof val === 'number') {
      return !isNaN(val) && isFinite(val);
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed === '') return false;
      const cleaned = trimmed.replace(/,/g, '').replace(/^\$/, '').trim();
      if (cleaned === '') return false;
      // Must match a pure numeric pattern: optional sign, digits, optional decimal point and digits
      if (!/^[-+]?\d+(\.\d+)?$/.test(cleaned)) {
        return false;
      }
      const num = Number(cleaned);
      return !isNaN(num) && isFinite(num);
    }
    return false;
  }

  isColumnNumeric(data: any[], key: string): boolean {
    return this.isFullyNumericColumn(data, key);
  }

  // ================= Toolbar Action Buttons =================
  toggleFilter() {
    this.isFilterVisible = !this.isFilterVisible;
  }

  toggleSummary() {
    this.isSummaryVisible = !this.isSummaryVisible;
    setTimeout(() => {
      if (this.dataGrid && this.dataGrid.instance) {
        this.dataGrid.instance.updateDimensions();
      }
    }, 50);
  }

  clearFilters() {
    if (this.dataGrid && this.dataGrid.instance) {
      this.dataGrid.instance.clearFilter();
    }
    this.filterValue = null;
  }

  refreshGrid() {
    if (this.dataGrid && this.dataGrid.instance) {
      this.dataGrid.instance.refresh();
    }
  }

  showColumnChooser() {
    if (this.dataGrid && this.dataGrid.instance) {
      this.dataGrid.instance.showColumnChooser();
    }
  }

  toggleFullScreen() {
    this.isFullScreen = !this.isFullScreen;
  }

  // ================= Export Handlers =================
  onExporting(e: any) {
    const safeName = (this.exportFileName || 'DataGrid_Export').replace(
      /[^a-zA-Z0-9_-]/g,
      '_',
    );

    if (e.format === 'pdf') {
      const doc = new jsPDF('landscape', 'pt', 'a4');
      exportDataGridToPdf({
        jsPDFDocument: doc,
        component: e.component,
      }).then(() => {
        doc.save(`${safeName}.pdf`);
      });
    } else {
      const workbook = new Workbook();
      const worksheet = workbook.addWorksheet('Export');

      exportDataGridToXLSX({
        component: e.component,
        worksheet,
        autoFilterEnabled: true,
      }).then(() => {
        workbook.xlsx.writeBuffer().then((buffer) => {
          saveAs(
            new Blob([buffer], { type: 'application/octet-stream' }),
            `${safeName}.xlsx`,
          );
        });
      });
      e.cancel = true;
    }
  }

  exportExcelManual() {
    if (!this.dataGrid || !this.dataGrid.instance) return;
    const safeName = (this.exportFileName || 'DataGrid_Export').replace(
      /[^a-zA-Z0-9_-]/g,
      '_',
    );
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Export');

    exportDataGridToXLSX({
      component: this.dataGrid.instance,
      worksheet,
      autoFilterEnabled: true,
    }).then(() => {
      workbook.xlsx.writeBuffer().then((buffer) => {
        saveAs(
          new Blob([buffer], { type: 'application/octet-stream' }),
          `${safeName}.xlsx`,
        );
      });
    });
  }

  close() {
    this.visible = false;
    this.isSummaryVisible = false;
    this.visibleChange.emit(false);
    this.closed.emit();
  }
}

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    DxPopupModule,
    DxDataGridModule,
    DxButtonModule,
    DxTooltipModule,
  ],
  declarations: [PopupDatagridComponent],
  exports: [PopupDatagridComponent],
})
export class PopupDatagridModule {}
