import { CommonModule, PercentPipe } from '@angular/common';
import {
  Component,
  HostListener,
  NgModule,
  OnInit,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BrowserModule } from '@angular/platform-browser';
import CustomStore from 'devextreme/data/custom_store';
import notify from 'devextreme/ui/notify';

import {
  DxLoadIndicatorModule,
  DxFunnelModule,
  DxButtonModule,
  DxDropDownButtonModule,
  DxTabsModule,
  DxTextBoxModule,
  DxToolbarModule,
  DxLookupModule,
  DxDateBoxModule,
  DxTreeViewModule,
  DxFormModule,
  DxDropDownBoxModule,
  DxSelectBoxModule,
  DxChartModule,
  DxPieChartModule,
  DxTagBoxModule,
  DxLoadPanelModule,
  DxDataGridModule,
  DxDataGridComponent,
  DxPopupModule,
} from 'devextreme-angular';
import { DataService } from 'src/app/services';
import { PopupDatagridModule } from 'src/app/components';
import { animate, style, transition, trigger } from '@angular/animations';
import { Router, ActivatedRoute, Params } from '@angular/router';
import { DxTagBoxTypes } from 'devextreme-angular/ui/tag-box';
import DataSource from 'devextreme/data/data_source';

@Component({
    selector: 'app-finance-dashboard',
    templateUrl: './finance-dashboard.component.html',
    styleUrls: ['./finance-dashboard.component.scss'],
    animations: [
        trigger('toggleRows', [
            transition(':enter', [
                style({ height: '0', opacity: 0 }),
                animate('300ms ease-out', style({ height: '*', opacity: 1 })),
            ]),
            transition(':leave', [
                style({ height: '*', opacity: 1 }),
                animate('300ms ease-in', style({ height: '0', opacity: 0 })),
            ]),
        ]),
    ],
    standalone: false
})
export class FinanceDashboardComponent implements OnInit, OnDestroy {
  @ViewChild('insuranceTagBox', { static: false }) insuranceTagBox: any;

  @ViewChild(DxDataGridComponent, { static: true })
  dataGrid!: DxDataGridComponent;

  @HostListener('window:resize')
  onResize() {
    this.chartSize = { width: window.innerWidth * 0.95 };

    const chartConfigs = [
      { id: 'claimAnalysisChart', instance: this.chartInstance },
      { id: 'insuranceAgeingChart', instance: this.ageingChartInstance },
    ];

    chartConfigs.forEach(({ id, instance }) => {
      if (!instance) return;

      if (this.isZoomedIn(id)) {
        const targetChart = document.getElementById(id);
        if (targetChart) {
          const size = {
            width: Math.floor(targetChart.clientWidth - 20),
            height: Math.floor(targetChart.clientHeight - 40),
          };
          if (id === 'claimAnalysisChart') this.claimAnalysisChartSize = size;
          else this.insuranceAgeingChartSize = size;
          instance.option('size', size);
          instance.render();
        }
      } else {
        const defaultSize = {
          width: Math.floor(window.innerWidth * 0.95),
          height: 380,
        };
        if (id === 'claimAnalysisChart') this.claimAnalysisChartSize = defaultSize;
        else this.insuranceAgeingChartSize = defaultSize;
        instance.option('size', defaultSize);
        instance.render();
      }
    });
  }
  chartSize = { width: window.innerWidth * 0.95 };
  claimAnalysisChartSize: { width: number; height: number } = {
    width: Math.floor(window.innerWidth * 0.95),
    height: 380,
  };
  insuranceAgeingChartSize: { width: number; height: number } = {
    width: Math.floor(window.innerWidth * 0.95),
    height: 380,
  };
  insurancePopupVisible = false;
  pipe = new PercentPipe('en-US');

  dateForm = {
    fromdate: '',
    todate: '',
    AsOnDate: '',
  };
  isTakenBackAmountAvailable: boolean = false;
  vibleExportBtn: boolean = true;
  SearchOnDatasource: any;
  searchOnvalue: any;
  EncountrTypeDatasource: any;
  encountertypevalue: any;
  encountertypeNewvalue: any[] = [];
  insuranceDataSource: any;
  insuranceValue: any;
  insuranceNewValue: any[] = [];
  DepartmentDatasource: any;
  DepartmentValue: any;
  DepartmentNewValue: any[] = [];
  facilityvalue: any;
  modifiedFacilityDatasource: any;
  FacilityDataSource: any;
  CaseTypeDatasource: any;
  caseTypeValue: any;

  userId: any;
  loadingVisible: boolean = false;
  exportLoadingVisible: boolean = false;
  showGroups: boolean = true;

  chartInstance: any;
  ageingChartInstance: any;
  //===========graph datasource===========
  BarChartDataSource: any;
  pieChartDatasource: any;
  displayMode: any = 'full';

  insuranceDataSource1: any;

  insuranceSelectedItems: any[] = [];
  customMultiTagText: string = '';

  // DataGrid Popup states
  gridPopupVisible: boolean = false;
  gridPopupLoading: boolean = false;
  gridPopupTitle: string = 'Revenue Dashboard - All Data';
  gridPopupDataSource: any[] = [];
  gridPopupExportFileName: string = 'Finance_Dashboard_Data';
  gridPopupFilterValue: any = null;

  // Cache for export data response to optimize loading
  private cachedExportResponse: any = null;
  private cachedExportParamsKey: string = '';

  // Track double click timing for chart bars
  private lastClaimBarClickTime: number = 0;
  private lastClaimBarPoint: any = null;
  private lastClaimBarArgument: any = null;
  private lastAgeingBarClickTime: number = 0;
  private lastAgeingBarPoint: any = null;
  private lastAgeingBarArgument: any = null;
  private lastDblClickHandled: boolean = false;

  exportOptions = [
    {
      id: 'pdf',
      text: 'As PDF',
      icon: 'exportpdf',
      onClick: () => this.export(),
    },
    {
      id: 'excel',
      text: 'As Excel',
      icon: 'exportxlsx',
      onClick: () => this.exportExcel(),
    },
  ];

  constructor(
    public service: DataService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    const dashboardID = '2';
    const parameter = 'Payer';

    this.insuranceDataSource1 = new DataSource<any>({
      load: () =>
        new Promise((resolve, reject) => {
          this.service.get_Parameter_List(dashboardID, parameter).subscribe({
            next: (response: any) => {
              const allPayers = response?.Parameters ?? [];
              const sorted = this.sortInsuranceDataSource(allPayers);
              resolve(sorted);
            },
            error: (error) => reject(error.message),
          });
        }),
    });
  }

  onInsuranceSelectionChanged(e: any) {
    console.log(e);
    this.insuranceSelectedItems = e.selectedRowsData;
    this.insuranceValue = e.selectedRowKeys;
    this.insuranceNewValue = this.insuranceValue.map((item: any) => item.ID);
  }

  onInsuranceDropdownOpened() {
    this.insurancePopupVisible = true;
  }

  handleInsuranceClick(event: MouseEvent) {
    // Prevent the dropdown from opening
    event.preventDefault();
    event.stopPropagation();
    this.openInsurancePopup();
  }

  private sortInsuranceDataSource(allPayers: any[]) {
    const selectedIds = this.insuranceValue?.map((item: any) => item.ID) || [];
    const selectedSet = new Set(selectedIds);

    return [
      // Selected payers first
      ...(this.insuranceValue || []),
      // Remaining payers
      ...allPayers.filter((item: any) => !selectedSet.has(item.ID)),
    ];
  }

  getInsuranceTooltip(): string {
    if (
      !this.insuranceSelectedItems ||
      this.insuranceSelectedItems.length === 0
    ) {
      return '';
    }

    return this.insuranceSelectedItems.map((item: any) => item.Name).join(', ');
  }

  onInsuranceValueChanged(e: any) {
    const selectedIDs = e.value || [];

    //Update the selected items based on selected IDs
    this.insuranceValue = this.insuranceSelectedItems.filter((item: any) =>
      selectedIDs.includes(item.ID),
    );

    this.insuranceNewValue = selectedIDs;
  }

  openInsurancePopup() {
    this.insurancePopupVisible = true;
  }

  onChartInitialized(e: any) {
    this.chartInstance = e.component;
  }

  onAgeingChartInitialized(e: any) {
    this.ageingChartInstance = e.component;
  }

  // Zoom and Export state
  zoomedCharts: Set<string> = new Set<string>();
  exportCharts: { [chartId: string]: boolean } = {};
  private outsideClickListener: any = null;

  chartExportOptions = [
    { id: 'PDF', text: 'PDF' },
    { id: 'PNG', text: 'PNG' },
    { id: 'JPEG', text: 'JPEG' },
    { id: 'SVG', text: 'SVG' },
    { id: 'PRINT', text: 'Print' },
  ];

  async exportCurrentChart(e: any, chartId: string, chartTitle: string) {
    const format = e.itemData?.id || e.id || 'PNG';
    this.exportLoadingVisible = true;
    const targetChart = document.getElementById(chartId);
    const chartEl =
      (targetChart?.querySelector('dx-chart, dx-pie-chart') as HTMLElement) ||
      targetChart;

    const filterText = this.getActiveFilterSummary();

    try {
      await this.service.exportSingleChart(
        'Finance Dashboard',
        chartTitle,
        filterText,
        chartEl,
        format,
      );
    } catch (err) {
      console.error('Failed to export chart:', err);
      notify('Export failed. Please try again.', 'error', 3000);
    } finally {
      this.exportLoadingVisible = false;
    }
  }

  isZoomedIn(chartId: string): boolean {
    return this.zoomedCharts.has(chartId);
  }

  isExportEnabled(chartId: string): boolean {
    return !!this.exportCharts[chartId];
  }

  getActiveFilterSummary(): string {
    const parts: string[] = [];

    // Search On
    const searchOnObj = this.SearchOnDatasource?.find(
      (x: any) => x.ID === this.searchOnvalue,
    );
    const searchOnName = searchOnObj ? searchOnObj.Name : this.searchOnvalue;
    if (searchOnName && String(searchOnName).trim()) {
      parts.push(`Search On: ${String(searchOnName).trim()}`);
    }

    // Date Range
    const fromDate = this.dateForm?.fromdate;
    const toDate = this.dateForm?.todate;
    if (fromDate && toDate) {
      parts.push(`Date: ${fromDate} to ${toDate}`);
    } else if (fromDate) {
      parts.push(`From Date: ${fromDate}`);
    } else if (toDate) {
      parts.push(`To Date: ${toDate}`);
    }

    // Date As On
    const asOnDate = this.dateForm?.AsOnDate;
    if (asOnDate && String(asOnDate).trim()) {
      parts.push(`Date As On: ${String(asOnDate).trim()}`);
    }

    // Encounter Type
    if (this.encountertypevalue && (Array.isArray(this.encountertypevalue) ? this.encountertypevalue.length > 0 : true)) {
      const selectedIds = (Array.isArray(this.encountertypevalue) ? this.encountertypevalue : [this.encountertypevalue])
        .map((v: any) => (typeof v === 'object' && v !== null ? String(v.ID ?? v.id) : String(v)).trim());
      const encNames = (this.EncountrTypeDatasource || [])
        .filter((e: any) => selectedIds.includes(String(e.ID).trim()))
        .map((e: any) => e.Name);
      if (encNames.length > 0) {
        parts.push(`Encounter Type: ${encNames.join(', ')}`);
      } else if (selectedIds.length > 0 && selectedIds[0]) {
        parts.push(`Encounter Type: ${selectedIds.join(', ')}`);
      }
    }

    // Facility
    if (this.facilityvalue && (Array.isArray(this.facilityvalue) ? this.facilityvalue.length > 0 : true)) {
      const selectedIds = (Array.isArray(this.facilityvalue) ? this.facilityvalue : [this.facilityvalue])
        .map((v: any) => (typeof v === 'object' && v !== null ? String(v.ID ?? v.id) : String(v)).trim());
      const facNames = (this.FacilityDataSource || [])
        .filter((f: any) => selectedIds.includes(String(f.ID).trim()))
        .map((f: any) => f.ShortName || f.Name);
      if (facNames.length > 0) {
        parts.push(`Facility: ${facNames.join(', ')}`);
      } else if (selectedIds.length > 0 && selectedIds[0]) {
        parts.push(`Facility: ${selectedIds.join(', ')}`);
      }
    }

    // Department
    if (this.DepartmentValue && (Array.isArray(this.DepartmentValue) ? this.DepartmentValue.length > 0 : true)) {
      const selectedIds = (Array.isArray(this.DepartmentValue) ? this.DepartmentValue : [this.DepartmentValue])
        .map((v: any) => (typeof v === 'object' && v !== null ? String(v.ID ?? v.id) : String(v)).trim());
      const deptNames = (this.DepartmentDatasource || [])
        .filter((d: any) => selectedIds.includes(String(d.ID).trim()))
        .map((d: any) => d.Name);
      if (deptNames.length > 0) {
        parts.push(`Department: ${deptNames.join(', ')}`);
      } else if (selectedIds.length > 0 && selectedIds[0]) {
        parts.push(`Department: ${selectedIds.join(', ')}`);
      }
    }

    // Insurance
    if (this.insuranceSelectedItems && this.insuranceSelectedItems.length > 0) {
      const insNames = this.insuranceSelectedItems.map((i: any) => i.Name);
      if (insNames.length > 0) {
        parts.push(`Insurance: ${insNames.join(', ')}`);
      }
    } else if (this.insuranceValue && (Array.isArray(this.insuranceValue) ? this.insuranceValue.length > 0 : true)) {
      const selectedIds = (Array.isArray(this.insuranceValue) ? this.insuranceValue : [this.insuranceValue])
        .map((v: any) => (typeof v === 'object' && v !== null ? String(v.ID ?? v.id) : String(v)).trim());
      const insNames = (this.insuranceDataSource || [])
        .filter((i: any) => selectedIds.includes(String(i.ID).trim()))
        .map((i: any) => i.Name);
      if (insNames.length > 0) {
        parts.push(`Insurance: ${insNames.join(', ')}`);
      } else if (selectedIds.length > 0 && selectedIds[0]) {
        parts.push(`Insurance: ${selectedIds.join(', ')}`);
      }
    }

    return parts.join('\n');
  }

  async onChartExporting(e: any, chartId: string, chartTitle: string) {
    if (e.cancel) return;
    e.cancel = true; // Prevent DevExtreme default export

    this.exportLoadingVisible = true;
    const targetChart = document.getElementById(chartId);
    const chartEl =
      (targetChart?.querySelector('dx-chart, dx-pie-chart') as HTMLElement) ||
      targetChart ||
      e.element;

    const filterText = this.getActiveFilterSummary();

    try {
      await this.service.exportSingleChart(
        'Finance Dashboard',
        chartTitle,
        filterText,
        chartEl,
        e.format,
        e.fileName,
      );
    } catch (err) {
      console.error('Failed to export chart:', err);
      notify('Export failed. Please try again.', 'error', 3000);
    } finally {
      this.exportLoadingVisible = false;
    }
  }

  zoomChart(chartId: string): void {
    const allCharts = document.querySelectorAll('.ChartContent');
    const targetChart = document.getElementById(chartId);

    if (!targetChart) {
      console.error(`Chart with ID '${chartId}' not found.`);
      return;
    }

    if (this.zoomedCharts.has(chartId)) {
      this.zoomOut(allCharts, targetChart);
      return;
    }

    targetChart.classList.add('zoomed-in');
    this.zoomedCharts.add(chartId);
    this.exportCharts[chartId] = true;

    allCharts.forEach((chart) => {
      if (chart.id !== chartId) {
        chart.classList.add('blurred');
      }
    });

    const instance =
      chartId === 'claimAnalysisChart'
        ? this.chartInstance
        : chartId === 'insuranceAgeingChart'
        ? this.ageingChartInstance
        : null;

    if (instance) {
      setTimeout(() => {
        const w = Math.floor(targetChart.clientWidth - 20);
        const h = Math.floor(targetChart.clientHeight - 40);
        const size = { width: w, height: h };
        if (chartId === 'claimAnalysisChart') {
          this.claimAnalysisChartSize = size;
        } else {
          this.insuranceAgeingChartSize = size;
        }
        instance.option('size', size);
        instance.render();
      }, 50);
    }

    if (this.outsideClickListener) {
      document.body.removeEventListener('click', this.outsideClickListener);
    }

    this.outsideClickListener = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest('.ChartContent') &&
        !target.closest('.dx-overlay') &&
        !target.closest('.dx-menu-items-container') &&
        !target.closest('.dx-export-menu')
      ) {
        this.zoomOut(allCharts, targetChart);
      }
    };

    setTimeout(() => {
      if (this.outsideClickListener) {
        document.body.addEventListener('click', this.outsideClickListener);
      }
    }, 0);
  }

  zoomOut(allCharts: NodeListOf<Element>, targetChart: HTMLElement): void {
    targetChart.classList.remove('zoomed-in');
    allCharts.forEach((chart) => chart.classList.remove('blurred'));
    this.zoomedCharts.delete(targetChart.id);
    this.exportCharts[targetChart.id] = false;

    const instance =
      targetChart.id === 'claimAnalysisChart'
        ? this.chartInstance
        : targetChart.id === 'insuranceAgeingChart'
        ? this.ageingChartInstance
        : null;

    if (instance) {
      const defaultSize = {
        width: Math.floor(window.innerWidth * 0.95),
        height: 380,
      };
      if (targetChart.id === 'claimAnalysisChart') {
        this.claimAnalysisChartSize = defaultSize;
      } else {
        this.insuranceAgeingChartSize = defaultSize;
      }
      instance.option('size', defaultSize);
      instance.render();
    }

    if (this.outsideClickListener) {
      document.body.removeEventListener('click', this.outsideClickListener);
      this.outsideClickListener = null;
    }
  }

  ngOnInit(): void {
    setTimeout(() => {
      this.get_initial_data();
    }, 500);
  }

  ngOnDestroy(): void {
    this.loadingVisible = false;
    this.exportLoadingVisible = false;
    if (this.outsideClickListener) {
      document.body.removeEventListener('click', this.outsideClickListener);
      this.outsideClickListener = null;
    }
  }

  //================== Call initial value fetching ==========
  get_initial_data() {
    const storedUserId = sessionStorage.getItem('paramsid');

    if (storedUserId && storedUserId !== 'undefined') {
      this.setUserIdAndFetchData(storedUserId);
    } else {
      this.route.queryParams.subscribe((params: Params) => {
        const queryUserId = params['userId'];
        if (queryUserId && queryUserId !== 'undefined') {
          sessionStorage.setItem('paramsid', queryUserId);
          this.setUserIdAndFetchData(queryUserId);
        } else {
          console.warn('No user data available, redirecting to login.');
          this.loadingVisible = false;
          this.router.navigate(['/auth/login']);
        }
      });
    }
  }

  private setUserIdAndFetchData(userId: string) {
    this.userId = userId;
    this.getValuesOfInitData();
  }

  //===================== Fetch init dataSource =========================
  getValuesOfInitData() {
    this.loadingVisible = true;

    this.service
      .get_Finance_Dashboard_InitData(this.userId)
      .subscribe((response: any) => {
        if (response) {
          this.SearchOnDatasource = response.SearchOn;
          this.EncountrTypeDatasource = response.EncounterType;
          this.insuranceDataSource = response.Insurance;
          this.DepartmentDatasource = response.Department;
          this.FacilityDataSource = response.Facility;
          this.modifiedFacilityDatasource = this.makeAsyncDataSourceFromJson(
            response.Facility,
          );

          this.dateForm = {
            fromdate: response.DateFrom,
            todate: response.DateTo,
            AsOnDate: response.DateAsOn,
          };

          this.searchOnvalue =
            this.SearchOnDatasource.find((obj: any) => obj.Default === '1')
              ?.ID ?? ' ';

          this.facilityvalue = this.FacilityDataSource.filter(
            (item: any) => item.Default === '1',
          ).map((item: any) => item.ID);
        }

        this.get_graph_DataSource(1); // Opened
      });
  }

  //================== Fetch data of graph datasource ====================
  async get_graph_DataSource(action: number = 1) {
    const startTime = performance.now();
    this.loadingVisible = true;
    this.showGroups = false;
    this.cachedExportResponse = null;
    this.cachedExportParamsKey = '';

    const { fromdate, todate, AsOnDate } = this.dateForm;

    const payloadParams = {
      searchValue: this.searchOnvalue,
      dateFrom: fromdate,
      dateTo: todate,
      asOnDate: AsOnDate,
      encounterType: this.encountertypeNewvalue.join(','),
      facility: this.facilityvalue.join(','),
      insurance: this.insuranceNewValue.join(','),
      department: this.DepartmentNewValue.join(','),
    };

    this.service
      .get_Finance_Home_Dashboard_Datasource(
        payloadParams.searchValue,
        payloadParams.dateFrom,
        payloadParams.dateTo,
        payloadParams.asOnDate,
        payloadParams.encounterType,
        payloadParams.facility,
        payloadParams.insurance,
        payloadParams.department,
      )
      .subscribe({
        next: (response: any) => {
          const endTime = performance.now();
          const durationInSeconds = ((endTime - startTime) / 1000).toFixed(2);

          if (response.flag === '1') {
            this.BarChartDataSource = (response.claimanalysis || []).map(
              (item: any) => {
                const paidPercentage =
                  item.RemittedAmount > 0
                    ? (item.PaidAmount / item.RemittedAmount) * 100
                    : 0;

                //   const rejectedPercentage =
                // item.RemittedAmount > 0
                //   ? (item.PaidAmount / item.RemittedAmount) * 100
                //   : 0;

                return {
                  ...item,
                  PaidPercentage: Number(paidPercentage.toFixed(2)),
                };
              },
            );

            console.log('latest datasource:', this.BarChartDataSource);

            this.pieChartDatasource = response.claimeageing;

            this.isTakenBackAmountAvailable =
              response.claimanalysis?.some(
                (item: any) => item.TakenBackAmount >= 0,
              ) ?? false;
          } else {
            notify(`${response.message}`, 'error', 3000);
          }

          this.logDashboardActivity(
            action,
            durationInSeconds,
            payloadParams,
            0,
          );
          this.loadingVisible = false;
        },
        error: (err) => {
          notify('Failed to load dashboard data.', 'error', 3000);
          console.error(err);
          this.loadingVisible = false;
        },
      });
  }

  onMultiTagEncounterTypePreparing(args: DxTagBoxTypes.MultiTagPreparingEvent) {
    const selectedItemsLength: any = args.selectedItems?.length;
    const totalCount = this.EncountrTypeDatasource.length;

    if (selectedItemsLength < totalCount) {
      this.encountertypeNewvalue = this.encountertypevalue;
      args.cancel = true;
    } else {
      args.text = `All`;
      this.encountertypeNewvalue = [];
    }
  }

  onMultiTagDepartmentPreparing(args: DxTagBoxTypes.MultiTagPreparingEvent) {
    const selectedItemsLength: any = args.selectedItems?.length;
    const totalCount = this.DepartmentDatasource.length;

    if (selectedItemsLength < totalCount) {
      this.DepartmentNewValue = this.DepartmentValue;
      args.cancel = true;
    } else {
      args.text = `All`;
      this.DepartmentNewValue = [];
    }
  }

  onMultiTagInsurancePreparing(args: DxTagBoxTypes.MultiTagPreparingEvent) {
    const selectedItemsLength: any = args.selectedItems?.length;
    const totalCount = this.insuranceDataSource.length;

    if (selectedItemsLength < totalCount) {
      this.insuranceNewValue = this.insuranceValue;
      args.cancel = true;
    } else {
      args.text = `All`;
      this.insuranceNewValue = [];
    }
  }

  //===========show filter div by clicking showing div========
  Show_toggle_Groups_By_Div_click(): void {
    this.showGroups = true;
  }
  //================= hide and show filter div ===============
  toggleGroups(): void {
    this.showGroups = !this.showGroups;
  }
  //===================Custom label for pie chart ===========
  customizeLabel(arg: any) {
    return `${arg.point.data.Percentage}%`;
  }

  customizeTooltip = (args: any) => {
    return {
      text: `${this.MillioncustomizeLabel(args)}`,
    };
  };

  //=============== Custom Label for Bard chart =============
  MillioncustomizeLabel = (args: any): string => {
    const value = args.value;
    const seriesName = args.seriesName; // which bar: Paid, Claimed, etc.
    const data = args.point?.data;
    // ===== format value =====
    let formattedValue = '';
    if (value >= 1000000) {
      formattedValue = `${(value / 1000000).toFixed(2)} M`;
    } else if (value > 0) {
      formattedValue = `${(value / 1000).toFixed(2)} K`;
    } else {
      formattedValue = `${value}`;
    }
    // ===== show % only for Paid bar =====
    if (seriesName === 'Paid' && data?.PaidPercentage !== undefined) {
      return `${formattedValue} (RR : ${data.PaidPercentage}%)`;
    }

    return formattedValue;
  };

  //=========MAking cutom datasource for facility datagrid and dropdown loADING=======
  makeAsyncDataSourceFromJson(jsonData: any) {
    return new CustomStore({
      loadMode: 'raw',
      key: 'ID',
      load: () => {
        return new Promise((resolve, reject) => {
          try {
            resolve(jsonData);
          } catch (error) {
            reject(error);
          }
        });
      },
    });
  }
  //=========== reorder list options to selected data to the top side ========
  reorderDataSource(selectedvalues: string, datsourceName: string) {
    // Filter the selected items
    const selectedItems = (this as any)[datsourceName].filter((item: any) =>
      (this as any)[selectedvalues].includes(item.ID),
    );
    const nonSelectedItems = (this as any)[datsourceName].filter(
      (item: any) => !(this as any)[selectedvalues].includes(item.ID),
    );

    // Store only the selected IDs in the correct `*Newvalue`
    switch (selectedvalues) {
      case 'encountertypevalue':
        this.encountertypeNewvalue = selectedItems.map((item: any) => item.ID);
        break;
      case 'DepartmentValue':
        this.DepartmentNewValue = selectedItems.map((item: any) => item.ID);
        break;
    }

    nonSelectedItems.sort((a: any, b: any) => a.Name.localeCompare(b.Name));
    (this as any)[datsourceName] = [...selectedItems, ...nonSelectedItems];
  }
  //===========Function to handle selection change and sort the data==========
  onSelectionChanged(event: any, jsonData: any[], dataSourceKey: string): void {
    // console.log('Original JSON Data:', jsonData);
    // const selectedRows = event.selectedRowsData;
    // const selectedRowIds = selectedRows.map((row: any) => row.ID);
    // const unselectedRows = jsonData.filter(
    //   (row: any) => !selectedRowIds.includes(row.ID)
    // );
    // const reorderedData = [...selectedRows, ...unselectedRows];
    // ( this as any)[dataSourceKey] = this.makeAsyncDataSourceFromJson(reorderedData);
    // this.dataGrid.instance.refresh();
  }

  barChartcustomizeTooltip = (pointInfo: any) => {
    const data = pointInfo.point.data;

    return {
      text: `
        Recovery Rate: ${data.PaidPercentage}%
      `,
    };
  };

  //================== Log dashboard activity ==================
  logDashboardActivity(
    action: number,
    duration: string,
    payloadParams: any,
    exportFlag: number = 0,
  ) {
    const sessionID = sessionStorage.getItem('SessionID');

    const activityLogPayload: any = {
      sessionid: sessionID,
      action,
      dashboard: 'Finance Dashboard',
      duration: duration,
      export: exportFlag,
      FinanceParameter: payloadParams,
    };

    this.service.dashboard_activity_LogData(activityLogPayload).subscribe({
      next: () => console.log('Activity log saved with action:', action),
      error: (err) => console.error('Failed to save activity log', err),
    });
  }

  //===================== Apply Button Clicked ========================
  applyButtonClicked() {
    this.get_graph_DataSource(8); // Refreshed
  }


  //=================== PDF Export Function ====================
  export() {
    this.exportLoadingVisible = true;
    const exportDiv1 = document.querySelector('.ExportDiv1') as HTMLElement;
    const exportDiv2 = document.querySelector('.ExportDiv2') as HTMLElement;
    const exportDiv3 = document.querySelector('.ExportDiv3') as HTMLElement;
    const reportName = 'Finance Dashboard';

    const start = performance.now();

    this.service
      .exportGraphData(reportName, [exportDiv1, exportDiv2, exportDiv3])
      .then(() => {
        this.exportLoadingVisible = false;
        const end = performance.now();
        const duration = ((end - start) / 1000).toFixed(2);

        const payloadParams = {
          searchValue: this.searchOnvalue,
          dateFrom: this.dateForm.fromdate,
          dateTo: this.dateForm.todate,
          asOnDate: this.dateForm.AsOnDate,
          encounterType: this.encountertypeNewvalue.join(','),
          facility: this.facilityvalue.join(','),
          insurance: this.insuranceNewValue.join(','),
          department: this.DepartmentNewValue.join(','),
        };

        this.logDashboardActivity(8, duration, payloadParams, 1); // Closed + Export
      })
      .catch((error) => {
        this.exportLoadingVisible = false;
        console.error('Export failed:', error);
      });
  }

  //================== Excel Export Function ==================
  exportExcel() {
    this.showGroups = false;
    this.exportLoadingVisible = true;

    const { fromdate, todate, AsOnDate } = this.dateForm;

    this.service
      .get_Finance_Dashboard_Export_Data(
        this.searchOnvalue,
        fromdate,
        todate,
        AsOnDate,
        this.encountertypeNewvalue.join(','),
        this.facilityvalue.join(','),
        this.insuranceNewValue.join(','),
        this.DepartmentNewValue.join(','),
      )
      .subscribe((response: any) => {
        this.exportLoadingVisible = false;

        if (response && response.AgedReceivables && response.ClaimAnalysis) {
          this.service.exportToExcel(
            response.AgedReceivables,
            response.ClaimAnalysis,
            'ExportedFinanceDashboardData',
            'Aged Receivables',
            'Claim Analysis',
          );

          const payloadParams = {
            searchValue: this.searchOnvalue,
            dateFrom: fromdate,
            dateTo: todate,
            asOnDate: AsOnDate,
            encounterType: this.encountertypeNewvalue.join(','),
            facility: this.facilityvalue.join(','),
            insurance: this.insuranceNewValue.join(','),
            department: this.DepartmentNewValue.join(','),
          };

          const duration = '0'; // Optional: Calculate duration if needed
          this.logDashboardActivity(8, duration, payloadParams, 1); // Closed + Export
        } else {
          notify(`${response.message}`, 'error', 3000);
        }
      });
  }

  // ================= Double Click Graph Handlers =================
  onClaimAnalysisPointClick(e: any) {
    const now = Date.now();
    const isSamePoint =
      this.lastClaimBarPoint === e.target ||
      (this.lastClaimBarArgument &&
        e.target?.argument &&
        this.lastClaimBarArgument === e.target.argument);

    if (isSamePoint && now - this.lastClaimBarClickTime < 450) {
      this.lastDblClickHandled = true;
      setTimeout(() => (this.lastDblClickHandled = false), 500);
      this.openGraphDataPopup('claimAnalysis', e.target?.data || e.target);
      this.lastClaimBarClickTime = 0;
      this.lastClaimBarPoint = null;
      this.lastClaimBarArgument = null;
    } else {
      this.lastClaimBarClickTime = now;
      this.lastClaimBarPoint = e.target;
      this.lastClaimBarArgument = e.target?.argument || null;
    }
  }

  onClaimAnalysisChartDblClick() {
    if (this.lastDblClickHandled) return;
    this.openGraphDataPopup('claimAnalysis');
  }

  onInsuranceAgeingPointClick(e: any) {
    const now = Date.now();
    const isSamePoint =
      this.lastAgeingBarPoint === e.target ||
      (this.lastAgeingBarArgument &&
        e.target?.argument &&
        this.lastAgeingBarArgument === e.target.argument);

    if (isSamePoint && now - this.lastAgeingBarClickTime < 450) {
      this.lastDblClickHandled = true;
      setTimeout(() => (this.lastDblClickHandled = false), 500);
      this.openGraphDataPopup('insuranceAgeing', e.target?.data || e.target);
      this.lastAgeingBarClickTime = 0;
      this.lastAgeingBarPoint = null;
      this.lastAgeingBarArgument = null;
    } else {
      this.lastAgeingBarClickTime = now;
      this.lastAgeingBarPoint = e.target;
      this.lastAgeingBarArgument = e.target?.argument || null;
    }
  }

  onInsuranceAgeingChartDblClick() {
    if (this.lastDblClickHandled) return;
    this.openGraphDataPopup('insuranceAgeing');
  }

  private getExportParamsKey(): string {
    const { fromdate, todate, AsOnDate } = this.dateForm;
    return `${this.searchOnvalue}_${fromdate}_${todate}_${AsOnDate}_${this.encountertypeNewvalue.join(',')}_${this.facilityvalue.join(',')}_${this.insuranceNewValue.join(',')}_${this.DepartmentNewValue.join(',')}`;
  }

  openGraphDataPopup(graphType: 'claimAnalysis' | 'insuranceAgeing', pointData?: any) {
    this.gridPopupVisible = true;
    this.gridPopupFilterValue = null;

    let category = '';
    if (pointData) {
      if (typeof pointData === 'string') {
        category = pointData;
      } else {
        category =
          pointData.ResubmissionLevel ||
          pointData.Age ||
          pointData.argument ||
          (pointData.data &&
            (pointData.data.ResubmissionLevel ||
              pointData.data.Age ||
              pointData.data.argument)) ||
          pointData.value ||
          '';
      }
    }

    if (graphType === 'claimAnalysis') {
      this.gridPopupTitle = category
        ? `Claim Analysis - ${category}`
        : 'Claim Analysis - All Data';
      this.gridPopupExportFileName = category
        ? `Claim_Analysis_${String(category).replace(/\s+/g, '_')}`
        : 'Claim_Analysis_All_Data';
    } else {
      this.gridPopupTitle = category
        ? `Insurance Ageing - ${category}`
        : 'Insurance Ageing - All Data';
      this.gridPopupExportFileName = category
        ? `Insurance_Ageing_${String(category).replace(/\s+/g, '_')}`
        : 'Insurance_Ageing_All_Data';
    }

    const currentKey = this.getExportParamsKey();

    // Instant Loading: If we have cached export data for the current active filters, load instantly!
    if (this.cachedExportResponse && this.cachedExportParamsKey === currentKey) {
      this.applyPopupData(graphType, category, this.cachedExportResponse);
      return;
    }

    this.gridPopupLoading = true;
    this.gridPopupDataSource = [];

    const { fromdate, todate, AsOnDate } = this.dateForm;

    this.service
      .get_Finance_Dashboard_Export_Data(
        this.searchOnvalue,
        fromdate,
        todate,
        AsOnDate,
        this.encountertypeNewvalue.join(','),
        this.facilityvalue.join(','),
        this.insuranceNewValue.join(','),
        this.DepartmentNewValue.join(','),
      )
      .subscribe({
        next: (response: any) => {
          this.gridPopupLoading = false;
          if (
            response &&
            (response.flag === '1' ||
              response.flag === 1 ||
              response.message === 'Success' ||
              response.ClaimAnalysis ||
              response.AgedReceivables)
          ) {
            this.cachedExportResponse = response;
            this.cachedExportParamsKey = currentKey;
            this.applyPopupData(graphType, category, response);
          } else {
            notify(response?.message || 'Failed to load details', 'error', 3000);
          }
        },
        error: (err) => {
          this.gridPopupLoading = false;
          console.error('Error fetching export data for popup:', err);
          notify('Error fetching export details', 'error', 3000);
        },
      });
  }

  private applyPopupData(
    graphType: 'claimAnalysis' | 'insuranceAgeing',
    category: string,
    response: any,
  ) {
    let data: any[] = [];

    if (graphType === 'claimAnalysis') {
      data = response.ClaimAnalysis || [];
      const matchingCol = 'ResubmissionLevel';

      if (category && data.length > 0) {
        // Collect all distinct values of ResubmissionLevel in ClaimAnalysis
        const uniqueValues: string[] = Array.from(
          new Set(
            data
              .map((r) => String(r[matchingCol] ?? '').trim())
              .filter((v) => v.length > 0),
          ),
        );

        const filterVal =
          this.findBestMatchingValue(category, uniqueValues) || category;
        this.gridPopupFilterValue = [[matchingCol, '=', filterVal]];
        this.gridPopupTitle = `Claim Analysis - ${filterVal}`;
        this.gridPopupExportFileName = `Claim_Analysis_${String(filterVal).replace(/\s+/g, '_')}`;
      } else {
        this.gridPopupFilterValue = null;
        this.gridPopupTitle = 'Claim Analysis - All Data';
        this.gridPopupExportFileName = 'Claim_Analysis_All_Data';
      }
    } else {
      // Insurance Ageing
      const asOnDate = new Date(this.dateForm?.AsOnDate || new Date());

      // Prepare AgedReceivables and ensure each row has an 'Age' bucket and 'Days'
      data = (response.AgedReceivables || []).map((row: any) => {
        if (row.Age) return row;
        const dateStr =
          row.SubmissionTransactionDate ||
          row.EncounterEndDate ||
          row.EncounterStartDate;
        let ageBucket = 'Unknown';
        let days = 0;
        if (dateStr) {
          const claimDate = new Date(dateStr);
          days = Math.floor(
            (asOnDate.getTime() - claimDate.getTime()) / (1000 * 60 * 60 * 24),
          );
          if (days < 0) days = 0;
          if (days <= 30) ageBucket = '0-30';
          else if (days <= 60) ageBucket = '31-60';
          else if (days <= 90) ageBucket = '61-90';
          else if (days <= 120) ageBucket = '91-120';
          else if (days <= 150) ageBucket = '121-150';
          else if (days <= 180) ageBucket = '151-180';
          else ageBucket = '>180';
        }
        return {
          ...row,
          Age: ageBucket,
          Days: days,
        };
      });

      const matchingCol = 'Age';

      if (category && data.length > 0) {
        const uniqueValues: string[] = Array.from(
          new Set(
            data
              .map((r) => String(r[matchingCol] ?? '').trim())
              .filter((v) => v.length > 0),
          ),
        );

        const filterVal =
          this.findBestMatchingValue(category, uniqueValues) || category;
        this.gridPopupFilterValue = [[matchingCol, '=', filterVal]];
        this.gridPopupTitle = `Insurance Ageing - ${filterVal}`;
        this.gridPopupExportFileName = `Insurance_Ageing_${String(filterVal).replace(/\s+/g, '_')}`;
      } else {
        this.gridPopupFilterValue = null;
        this.gridPopupTitle = 'Insurance Ageing - All Data';
        this.gridPopupExportFileName = 'Insurance_Ageing_All_Data';
      }
    }

    this.gridPopupDataSource = data;
    this.gridPopupLoading = false;
  }

  findBestMatchingValue(category: string, candidates: string[]): string | null {
    if (!category || !candidates || candidates.length === 0) return null;
    const target = String(category).trim().toLowerCase();
    const targetClean = target.replace(/[\s_-]/g, '');

    // 1. Exact match (case-insensitive)
    const exact = candidates.find((c) => c.trim().toLowerCase() === target);
    if (exact) return exact;

    // 2. Normalized match (ignoring whitespace, underscores, hyphens)
    const norm = candidates.find(
      (c) => c.trim().toLowerCase().replace(/[\s_-]/g, '') === targetClean,
    );
    if (norm) return norm;

    // 3. Resubmission Level Semantic Match (Initial = 0, First/1st/1 = 1, Second/2nd/2 = 2, Third/3rd/3 = 3, Fourth/4th/4 = 4)
    const getLevel = (s: string): number => {
      const lower = s.toLowerCase().trim();
      if (lower.includes('initial') || lower === '0') return 0;
      if (
        lower.includes('first') ||
        lower.includes('1st') ||
        lower.includes(' 1') ||
        lower.endsWith('1') ||
        lower.includes('-1')
      )
        return 1;
      if (
        lower.includes('second') ||
        lower.includes('2nd') ||
        lower.includes(' 2') ||
        lower.endsWith('2') ||
        lower.includes('-2')
      )
        return 2;
      if (
        lower.includes('third') ||
        lower.includes('3rd') ||
        lower.includes(' 3') ||
        lower.endsWith('3') ||
        lower.includes('-3')
      )
        return 3;
      if (
        lower.includes('fourth') ||
        lower.includes('4th') ||
        lower.includes(' 4') ||
        lower.endsWith('4')
      )
        return 4;
      return -1;
    };

    const targetLevel = getLevel(target);
    if (targetLevel !== -1) {
      const levelMatch = candidates.find((c) => getLevel(c) === targetLevel);
      if (levelMatch) return levelMatch;
    }

    // 4. Age format normalization (e.g. "> 180" vs ">180", "0 - 30" vs "0-30")
    const cleanAge = (s: string) =>
      s.replace(/\s+/g, '').replace('>=', '>').toLowerCase();
    const ageMatch = candidates.find((c) => cleanAge(c) === cleanAge(target));
    if (ageMatch) return ageMatch;

    // 5. Substring match (either contains the other)
    const contains = candidates.find((c) => {
      const cLow = c.trim().toLowerCase();
      return cLow.includes(target) || target.includes(cLow);
    });
    if (contains) return contains;

    return null;
  }
}

@NgModule({
  imports: [
    CommonModule,
    DxLoadIndicatorModule,
    DxFunnelModule,
    DxButtonModule,
    DxDropDownButtonModule,
    DxTabsModule,
    DxTextBoxModule,
    DxToolbarModule,
    BrowserModule,
    DxLookupModule,
    DxDateBoxModule,
    DxTreeViewModule,
    DxFormModule,
    DxDropDownBoxModule,
    DxSelectBoxModule,
    DxChartModule,
    DxPieChartModule,
    DxTagBoxModule,
    DxLoadPanelModule,
    DxDataGridModule,
    FormsModule,
    DxPopupModule,
    PopupDatagridModule,
  ],
  declarations: [FinanceDashboardComponent],
  exports: [FinanceDashboardComponent],
})
export class FinanceDashboardModule {}
