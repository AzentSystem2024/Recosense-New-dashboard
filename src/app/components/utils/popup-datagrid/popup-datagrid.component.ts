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

  //** Optional list of column names to explicitly exclude from summaries (facilityid is always excluded by default) */
  @Input() excludeSummaryColumns: string[] = ['facilityid', 'facility_id', 'facility id'];

  @Output() closed = new EventEmitter<void>();

  // Theme state
  isDark: boolean = false;
  private themeSub?: Subscription;

  // Toolbar button toggle states (Default false so header filter & filter row toggle on click)
  isFilterVisible: boolean = false;
  isSummaryVisible: boolean = true;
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
    if (!this.dataSource || !Array.isArray(this.dataSource) || this.dataSource.length === 0) {
      this.normalizedDataSource = [];
      this.computedColumns = this.columns || [];
      this.computedSummaryItems = (this.summaryColumns || []).filter(
        (cfg) => cfg && cfg.column && !this.isExcludedSummaryColumn(cfg.column)
      );
      return;
    }

    // 1. Normalize data (parse numeric strings so sum and formatting work properly)
    this.normalizedDataSource = this.normalizeData(this.dataSource);

    // 2. Build or use columns
    if (this.columns && this.columns.length > 0) {
      this.computedColumns = this.columns;
    } else {
      this.computedColumns = this.generateColumnsFromData(this.normalizedDataSource);
    }

    // 3. Build or use summary items
    let rawSummaries: any[] = [];
    if (this.summaryColumns && this.summaryColumns.length > 0) {
      rawSummaries = this.summaryColumns.map((cfg) => ({
        column: cfg.column,
        summaryType: cfg.summaryType || 'sum',
        valueFormat: cfg.valueFormat || '#,##0.00',
        displayFormat: cfg.displayFormat || 'Total: {0}',
      }));
    } else {
      rawSummaries = this.autoDetectSummaryItems(
        this.normalizedDataSource,
        this.computedColumns
      );
    }

    // Exclude facilityid and any configured excluded summary columns
    this.computedSummaryItems = rawSummaries.filter(
      (item) => item && item.column && !this.isExcludedSummaryColumn(item.column)
    );
  }

  private normalizeData(data: any[]): any[] {
    if (!data || data.length === 0) return [];
    const firstRow = data[0];
    const keys = Object.keys(firstRow);

    const numericKeys = keys.filter((key) => {
      if (this.isExcludedSummaryColumn(key)) {
        return false;
      }
      return this.isColumnNumeric(data, key);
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
            const cleaned = val.replace(/,/g, '').trim();
            const num = Number(cleaned);
            if (!isNaN(num)) {
              copy[key] = num;
            }
          }
        }
      });
      return copy;
    });
  }

  /** Checks if a column name corresponds to facilityid or any other excluded summary column */
  isExcludedSummaryColumn(field: any): boolean {
    if (!field) return true;
    const str = String(field).trim().toLowerCase();
    const clean = str.replace(/[\s_-]/g, '');

    // Exclude facilityid in any form: facilityid, facility_id, facility id, facilityId, facid, facility
    if (
      clean === 'facilityid' ||
      clean === 'facility' ||
      clean === 'facid' ||
      clean === 'facilitycode' ||
      clean === 'facilityno'
    ) {
      return true;
    }

    // Check optional custom excluded summary columns if provided
    if (this.excludeSummaryColumns && Array.isArray(this.excludeSummaryColumns)) {
      const matchCustom = this.excludeSummaryColumns.some((exc) => {
        const cleanExc = String(exc).trim().toLowerCase().replace(/[\s_-]/g, '');
        return cleanExc === clean || cleanExc === str;
      });
      if (matchCustom) return true;
    }

    // Also exclude generic identifiers/keys from auto summary: id, code, sn, etc.
    const skipKeys = ['id', 'year', 'month', 'day', 'code', 'sn', 'srno', 'index', 'key'];
    if (
      skipKeys.some(
        (k) =>
          clean === k ||
          str === k ||
          str.endsWith('_id') ||
          str.endsWith('id') ||
          clean.endsWith('id')
      )
    ) {
      return true;
    }

    return false;
  }

  private generateColumnsFromData(data: any[]): any[] {
    const firstRow = data[0];
    if (!firstRow) return [];

    const keys = Object.keys(firstRow);
    return keys.map((key) => {
      const sampleVal = this.getNonEmptyValue(data, key);
      const isNumber =
        typeof sampleVal === 'number' ||
        (!isNaN(Number(sampleVal)) &&
          sampleVal !== '' &&
          sampleVal !== null &&
          typeof sampleVal !== 'boolean');
      const isDate =
        sampleVal instanceof Date ||
        (typeof sampleVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(sampleVal));

      const col: any = {
        dataField: key,
        caption: this.formatCaption(key),
        allowSorting: true,
        allowFiltering: true,
      };

      if (isNumber) {
        col.dataType = 'number';
        col.alignment = 'right';
        const hasDecimals = data.slice(0, 30).some((row) => {
          const val = Number(row[key]);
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

      if (col.dataType === 'number' || this.isColumnNumeric(data, field)) {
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

  private isColumnNumeric(data: any[], key: string): boolean {
    const sample = this.getNonEmptyValue(data, key);
    if (typeof sample === 'number') return true;
    if (typeof sample === 'string') {
      const cleaned = sample.replace(/,/g, '').trim();
      return !isNaN(Number(cleaned)) && cleaned !== '';
    }
    return false;
  }

  private formatCaption(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (str) => str.toUpperCase())
      .replace(/_/g, ' ')
      .trim();
  }

  // ================= Toolbar Action Buttons =================
  toggleFilter() {
    this.isFilterVisible = !this.isFilterVisible;
  }

  toggleSummary() {
    this.isSummaryVisible = !this.isSummaryVisible;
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
    const safeName = (this.exportFileName || 'DataGrid_Export').replace(/[^a-zA-Z0-9_-]/g, '_');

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
            `${safeName}.xlsx`
          );
        });
      });
      e.cancel = true;
    }
  }

  exportExcelManual() {
    if (!this.dataGrid || !this.dataGrid.instance) return;
    const safeName = (this.exportFileName || 'DataGrid_Export').replace(/[^a-zA-Z0-9_-]/g, '_');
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
          `${safeName}.xlsx`
        );
      });
    });
  }

  close() {
    this.visible = false;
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
