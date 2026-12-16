 import { CommonModule, PercentPipe } from '@angular/common';
import {
  Component,
  HostListener,
  NgModule,
  OnInit,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import {
  DxLoadIndicatorModule,
  DxFunnelModule,
  DxButtonModule,
  DxSelectBoxModule,
  DxDropDownButtonModule,
  DxDateBoxModule,
  DxDropDownBoxModule,
  DxFormModule,
  DxLookupModule,
  DxTabsModule,
  DxTextBoxModule,
  DxToolbarModule,
  DxTreeViewModule,
  DxTreeViewComponent,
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
import { BrowserModule } from '@angular/platform-browser';
import { trigger, style, transition, animate } from '@angular/animations';
import notify from 'devextreme/ui/notify';
import CustomStore from 'devextreme/data/custom_store';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DxTagBoxTypes } from 'devextreme-angular/ui/tag-box';
import DataSource from 'devextreme/data/data_source';

@Component({
    selector: 'app-main-home-page',
    templateUrl: './main-home-page.component.html',
    styleUrls: ['./main-home-page.component.scss'],
    providers: [DataService],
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
export class MainHomePageComponent implements OnInit, OnDestroy {
  @ViewChild('insuranceTagBox', { static: false }) insuranceTagBox: any;

  @ViewChild(DxTreeViewComponent, { static: false })
  treeView!: DxTreeViewComponent;

  @ViewChild(DxDataGridComponent, { static: true })
  dataGrid!: DxDataGridComponent;

  @HostListener('window:resize')
  onResize() {
    this.chartSize = { width: window.innerWidth * 0.95 };

    if (this.chartInstance) {
      if (this.isZoomedIn('remittanceRejectionChart')) {
        const targetChart = document.getElementById('remittanceRejectionChart');
        if (targetChart) {
          this.remittanceChartSize = {
            width: Math.floor(targetChart.clientWidth - 20),
            height: Math.floor(targetChart.clientHeight - 40),
          };
          this.chartInstance.option('size', this.remittanceChartSize);
          this.chartInstance.render();
        }
      } else {
        this.remittanceChartSize = {
          width: Math.floor(window.innerWidth * 0.95),
          height: 340,
        };
        this.chartInstance.option('size', this.remittanceChartSize);
        this.chartInstance.render();
      }
    }
  }
  chartSize = { width: window.innerWidth * 0.95 };
  remittanceChartSize: { width: number; height: number } = {
    width: Math.floor(window.innerWidth * 0.95),
    height: 340,
  };

  pipe = new PercentPipe('en-US');
  insurancePopupVisible = false;
  loadingVisible: boolean = false;
  exportLoadingVisible: boolean = false;
  vibleExportBtn: boolean = true;
  SearchOnDatasource: any;
  searchOnvalue: any;
  facilityvalue: any[] = [];
  FacilityDataSource: any;

  EncountrTypeDatasource: any;
  DenailCategoryDatasource: any;
  denialcategoryvalue: any[] = [];
  denialcategoryNewvalue: any[] = [];
  encountertypevalue: any[] = [];
  encountertypeNewvalue: any[] = [];
  DateFrom: any = new Date();
  DateTo: any = new Date();
  RejectionIndexDatasource: any;
  rejectionIndexvalue: any;
  blockDataSource: any;
  blockValue: any[] = [];
  blockNewValue: any[] = [];
  regionDataSource: any;
  RegionValue: any[] = [];
  ProviderTypeDatasource: any;
  ProviderTypevalue: any[] = [];
  insuranceDataSource: any;
  insuranceValue: any[] = [];
  insuranceNewValue: any[] = [];
  departmentDataSource: any;
  departmentValue: any[] = [];
  clinicianDataSource: any;
  clinicianValue: any[] = [];
  departmentNewValue: any[] = [];
  showGroups: boolean = true;

  //=================card data variables=====================
  ClaimsmrydataObj: any;
  claimData: any;
  //====================Variables for card data=================
  ClaimAmount: any = 0;
  claimPrcnt: any = 100;
  remittedAmt: any = 0;
  remittedPercnt: any = 0;
  paidAmt: any = 0;
  paidPrcnt: any = 0;
  deniedAmt: any = 0;
  deniedPrcnt: any = 0;
  balanceAmt: any = 0;
  balancePrcnt: any = 0;

  remittancePrcnt: any = 0;
  rejectionPrcnt: any = 0;
  userId: any;

  // =======================Demo Chart DataSources===================
  RemittanceRejectionPercentDatasource: any;
  CaseTypeRejectionDataSource: any;
  DenialGroupdataSource: any;
  DenialCategoryRejectionDataSource: any;
  BlockWiseRejectionDataSource: any;
  RejectionAccountabilityDataSource: any;
  ToptenInsuranceRejectedDataSource: any;
  TopTenFacilityRejectedDataSource: any;
  TopTenCodeRejectedDataSource: any;
  TopTenDepartmentWiseRejectedDataSource: any;
  TopTenDoctorWiseRejectedDataSource: any;
  modifiedFacilityDatasource: any;

  // ================= Popup DataGrid State =================
  gridPopupVisible: boolean = false;
  gridPopupTitle: string = 'Denial Dashboard - All Data';
  gridPopupDataSource: any[] = [];
  gridPopupLoading: boolean = false;
  gridPopupFilterValue: any = null;
  gridPopupExportFileName: string = 'Denial_Dashboard_All_Data';

  private cachedExportResponse: any = null;
  private cachedExportParamsKey: string = '';
  private lastPopupOpenTime: number = 0;
  dateForm = {
    fromdate: '',
    todate: '',
  };

  isloggedIn: any;
  ParamsUserId: any;
  chartInstance: any;
  displayMode: any = 'full';

  insuranceDataSource1: any;

  insuranceSelectedItems: any[] = [];
  customMultiTagText: string = '';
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
    private dataservice: DataService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    const dashboardID = '1';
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
    this.chartInstance.option('export.enabled', false);
  }
  ngOnInit(): void {
    setTimeout(() => {
      this.get_initial_data();
    }, 500);
  }

  // Zoom and Export state
  zoomedCharts: Set<string> = new Set<string>();
  exportCharts: { [chartId: string]: boolean } = {};
  private outsideClickListener: any = null;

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

    // Rejection Index
    const rejObj = this.RejectionIndexDatasource?.find(
      (x: any) => x.ID === this.rejectionIndexvalue,
    );
    const rejName = rejObj ? rejObj.Name : this.rejectionIndexvalue;
    if (rejName && String(rejName).trim()) {
      parts.push(`Rejection Index: ${String(rejName).trim()}`);
    }

    // Facility
    if (this.facilityvalue && this.facilityvalue.length > 0) {
      const facNames = (this.FacilityDataSource || [])
        .filter((f: any) => this.facilityvalue.includes(f.ID))
        .map((f: any) => f.ShortName || f.Name);
      if (facNames.length > 0) {
        parts.push(`Facility: ${facNames.join(', ')}`);
      }
    }

    // Encounter Type
    if (this.encountertypevalue && this.encountertypevalue.length > 0) {
      const encNames = (this.EncountrTypeDatasource || [])
        .filter((e: any) => this.encountertypevalue.includes(e.ID))
        .map((e: any) => e.Name);
      if (encNames.length > 0) {
        parts.push(`Encounter Type: ${encNames.join(', ')}`);
      }
    }

    // Denial Category
    if (this.denialcategoryvalue && this.denialcategoryvalue.length > 0) {
      const catNames = (this.DenailCategoryDatasource || [])
        .filter((d: any) => this.denialcategoryvalue.includes(d.ID))
        .map((d: any) => d.Name);
      if (catNames.length > 0) {
        parts.push(`Denial Category: ${catNames.join(', ')}`);
      }
    }

    // Department
    if (this.departmentValue && this.departmentValue.length > 0) {
      const deptNames = (this.departmentDataSource || [])
        .filter((d: any) => this.departmentValue.includes(d.ID))
        .map((d: any) => d.Name);
      if (deptNames.length > 0) {
        parts.push(`Department: ${deptNames.join(', ')}`);
      }
    }

    // Clinician
    if (this.clinicianValue && this.clinicianValue.length > 0) {
      const clinNames = (this.clinicianDataSource || [])
        .filter((c: any) => this.clinicianValue.includes(c.ID))
        .map((c: any) => c.Name);
      if (clinNames.length > 0) {
        parts.push(`Clinician: ${clinNames.join(', ')}`);
      }
    }

    // Insurance
    if (this.insuranceSelectedItems && this.insuranceSelectedItems.length > 0) {
      const insNames = this.insuranceSelectedItems.map((i: any) => i.Name);
      if (insNames.length > 0) {
        parts.push(`Insurance: ${insNames.join(', ')}`);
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
        'Denial Dashboard',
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

    if (chartId === 'remittanceRejectionChart' && this.chartInstance) {
      setTimeout(() => {
        const w = Math.floor(targetChart.clientWidth - 20);
        const h = Math.floor(targetChart.clientHeight - 40);
        this.remittanceChartSize = { width: w, height: h };
        this.chartInstance.option('size', this.remittanceChartSize);
        this.chartInstance.option('export.enabled', true);
        this.chartInstance.render();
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

    if (targetChart.id === 'remittanceRejectionChart' && this.chartInstance) {
      this.remittanceChartSize = {
        width: Math.floor(window.innerWidth * 0.95),
        height: 340,
      };
      this.chartInstance.option('size', this.remittanceChartSize);
      this.chartInstance.option('export.enabled', false);
      this.chartInstance.render();
    } else {
      setTimeout(() => {
        const chartEl = targetChart.querySelector('dx-chart') || targetChart.querySelector('dx-pie-chart');
        if (chartEl) {
          const widget = (window as any).DevExpress?.viz?.dxChart?.getInstance(chartEl)
            || (window as any).DevExpress?.viz?.dxPieChart?.getInstance(chartEl);
          if (widget) {
            widget.render();
          }
        }
      }, 50);
    }

    if (this.outsideClickListener) {
      document.body.removeEventListener('click', this.outsideClickListener);
      this.outsideClickListener = null;
    }
  }

  ngOnDestroy(): void {
    this.loadingVisible = false;
    this.exportLoadingVisible = false;
    if (this.outsideClickListener) {
      document.body.removeEventListener('click', this.outsideClickListener);
      this.outsideClickListener = null;
    }
  }

  //===========show filter div by clicking showing div========
  Show_toggle_Groups_By_Div_click(): void {
    this.showGroups = true;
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

    switch (selectedvalues) {
      case 'encountertypevalue':
        this.encountertypeNewvalue = selectedItems.map((item: any) => item.ID);
        break;
      case 'denialcategoryvalue':
        this.denialcategoryNewvalue = selectedItems.map((item: any) => item.ID);
        break;
      case 'blockValue':
        this.blockNewValue = selectedItems.map((item: any) => item.ID);
        break;
      case 'departmentValue':
        this.departmentNewValue = selectedItems.map((item: any) => item.ID);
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
    //   (row: any) => !selectedRowIds.includes(row.ID),
    // );
    // const reorderedData = [...selectedRows, ...unselectedRows];
    // (this as any)[dataSourceKey] =
    //   this.makeAsyncDataSourceFromJson(reorderedData);
    // console.log('Updated DataSource:', (this as any)[dataSourceKey]);
    // this.dataGrid.instance.refresh();
  }

  // ======================== X-Axis value rotated and value custom==============
  formatXAxisText = (axisInfo: any): string => {
    const text = axisInfo.value;
    const parts = text.split(' ');
    const middleIndex = Math.ceil(parts.length / 2);
    const firstLine = parts.slice(0, middleIndex).join(' ');
    const secondLine = parts.slice(middleIndex).join(' ');
    return `${firstLine}\n${secondLine}`;
  };

  formatXAxisClinicianText = (axisInfo: any): string => {
    const text = (axisInfo?.value || '').toString().trim().toLowerCase();
    const words = text.split(/\s+/);
    const capitalize = (word: string) =>
      word ? word.charAt(0).toUpperCase() + word.slice(1) : '';
    const first = capitalize(words[0] || '');
    const second = capitalize(words[1] || '');
    return second ? `${first}\n${second}` : first;
  };

  //===================Custom label for pie chart ===========
  customizeLabel(arg: any) {
    const value = arg.valueText;
    if (value >= 1000000) {
      return `${(value / 1000000).toFixed(2)}M (${arg.percentText})`;
    } else {
      return `${(value / 1000).toFixed(2)}K (${arg.percentText})`;
    }
  }

  //=======Custom label for Million Values of chart ========
  MillioncustomizeLabel = (args: any): string => {
    const value = args.value;
    if (value >= 1000000) {
      return `${(value / 1000000).toFixed(2)} M`;
    } else if (value > 0) {
      return `${(value / 1000).toFixed(2)} K`;
    }
    return `${value}`; // Show as is if less than 1000
  };

  customizeTooltip = ({
    valueText,
    percent,
  }: {
    valueText: string;
    percent: number;
  }) => ({
    text: `${valueText} - ${this.pipe.transform(percent, '1.2-2')}`,
  });

  //======================top 10 insurance tooltip===================
  top10InsuranceDataCustomizeTooltip(arg: any) {
    return {
      text: `${arg.point.data.InsuranceName}`,
    };
  }

  //======================top 10 code tooltip===================
  top10CodeDataCustomizeTooltip(arg: any) {
    console.log('arg data', arg);
    return {
      text: `${arg.point.data.CPTName}`,
    };
  }

  //======================top 10 facility tooltip===================
  top10FacilityDataCustomizeTooltip(arg: any) {
    return {
      text: `${arg.point.data.FacilityName}`,
    };
  }

  //======================top 10 clinician tooltip===================
  top10ClinicianDataCustomizeTooltip(arg: any) {
    return {
      text: `${arg.point.data.ClinicianName}`,
    };
  }

  //======================top 10 department tooltip===================
  top10DepartmentDataCustomizeTooltip(arg: any) {
    return {
      text: `${arg.point.data.Department}`,
    };
  }

  //======================Denial Category tooltip===================
  DenialCategoryDataCustomizeTooltip(arg: any) {
    return {
      text: `${arg.point.data.Category}`,
    };
  }

  //======================Block Wise tooltip===================
  BlockWiseDataCustomizeTooltip(arg: any) {
    return {
      text: `${arg.point.data.Block}`,
    };
  }

  //======================rejection acountability tooltip===================
  RejectionAccountabilityDataCustomizeTooltip(arg: any) {
    return {
      text: `${arg.point.data.Accountability}`,
    };
  }

  toggleGroups(): void {
    this.showGroups = !this.showGroups;
  }

  customTagTemplate = (itemData: any) => {
    return `<span>${itemData.Name}</span>`;
  };

  //==================MAking cutom datasource for facility datagrid and dropdown loADING=======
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

  // Helper function to format values as K or M
  formatAmount(value: number): string {
    if (value < 1_000_000) {
      return (
        (value / 1_000).toFixed(2).replace(/(\d)(?=(\d{3})+\.)/g, '$1,') + ' K'
      );
    } else {
      return (
        (value / 1_000_000).toFixed(2).replace(/(\d)(?=(\d{3})+\.)/g, '$1,') +
        ' M'
      );
    }
  }

  //tagbox
  onMultiTagPreparing(args: DxTagBoxTypes.MultiTagPreparingEvent) {
    const selectedItemsLength: any = args.selectedItems?.length;
    const totalCount = this.EncountrTypeDatasource.length;
    console.log(selectedItemsLength, 'selecteditemslength');
    console.log(totalCount, 'total count');
    if (selectedItemsLength < totalCount) {
      this.encountertypeNewvalue = this.encountertypevalue;
      args.cancel = true;
    } else {
      args.text = `All`;
      this.encountertypeNewvalue = [];
    }
  }

  onMultiTagBlockPreparing(args: DxTagBoxTypes.MultiTagPreparingEvent) {
    const selectedItemsLength: any = args.selectedItems?.length;
    const totalCount = this.blockDataSource.length;

    if (selectedItemsLength < totalCount) {
      this.blockNewValue = this.blockValue;
      args.cancel = true;
    } else {
      args.text = `All`;
      this.blockNewValue = [];
    }
  }

  onMultiTagDepartmentPreparing(args: DxTagBoxTypes.MultiTagPreparingEvent) {
    const selectedItemsLength: any = args.selectedItems?.length;
    const totalCount = this.departmentDataSource.length;

    if (selectedItemsLength < totalCount) {
      this.departmentNewValue = this.departmentValue;
      args.cancel = true;
    } else {
      args.text = `All`;
      this.departmentNewValue = [];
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

  onMultiTagDenialCategoryPreparing(
    args: DxTagBoxTypes.MultiTagPreparingEvent,
  ) {
    const selectedItemsLength: any = args.selectedItems?.length;
    console.log(selectedItemsLength, 'selectedItemsLength');
    const totalCount = this.DenailCategoryDatasource.length;
    console.log(totalCount, 'total count');

    if (selectedItemsLength < totalCount) {
      this.denialcategoryNewvalue = this.denialcategoryvalue;
      args.cancel = true;
    } else {
      args.text = `All`;
      this.denialcategoryNewvalue = [];
    }
  }

  //================== Initial Data ========================
  get_initial_data() {
    let storedUserId = sessionStorage.getItem('paramsid');
    if (storedUserId && storedUserId !== 'undefined' && storedUserId !== null) {
      this.userId = storedUserId;
      this.getValuesOfInitData();
    } else {
      this.route.queryParams.subscribe((params: Params) => {
        let queryUserId = params['userId'];
        if (
          queryUserId &&
          queryUserId !== 'undefined' &&
          queryUserId !== null
        ) {
          this.userId = queryUserId;
          sessionStorage.setItem('paramsid', this.userId);
          this.getValuesOfInitData();
        } else {
          console.warn('No user data available, redirecting to login.');
          this.router.navigate(['/auth/login']);
        }
      });
    }
  }

  //===================== Fetch init dataSource =========================
  getValuesOfInitData() {
    this.loadingVisible = true;
    this.service.getInitData(this.userId).subscribe((response: any) => {
      if (response) {
        this.SearchOnDatasource = response.SearchOn || [];
        this.EncountrTypeDatasource = response.EncounterType || [];
        this.RejectionIndexDatasource = response.RejectionIndex || [];
        this.DenailCategoryDatasource = response.DenialCategory || [];
        this.blockDataSource = response.Block || [];
        this.insuranceDataSource = response.Insurance || [];
        this.departmentDataSource = response.Department || [];
        this.FacilityDataSource = response.Facility || [];
        this.clinicianDataSource = response.Clinician || [];
        this.modifiedFacilityDatasource = this.makeAsyncDataSourceFromJson(
          response.Facility,
        );

        this.dateForm = {
          fromdate: response.DateFrom,
          todate: response.DateTo,
        };

        this.searchOnvalue =
          this.SearchOnDatasource.find((obj: any) => obj.Default === '1')?.ID ||
          ' ';
        this.rejectionIndexvalue =
          this.RejectionIndexDatasource.find((obj: any) => obj.Default === '1')
            ?.ID || ' ';
        this.facilityvalue =
          this.FacilityDataSource.filter(
            (item: any) => item.Default === '1',
          ).map((item: any) => item.ID) || ' ';

        this.clinicianValue =
          this.clinicianDataSource
            .filter((item: any) => item.Default === '1')
            .map((item: any) => item.ID) || ' ';
      }
      this.get_graph_DataSource(1); // Opened
    });
  }

  //================== Fetch Data of Graph Datasource ====================
  async get_graph_DataSource(action: number = 1) {
    const startTime = performance.now();
    this.showGroups = false;
    this.loadingVisible = true;

    const { fromdate, todate } = this.dateForm;

    const payloadParams = {
      searchValue: this.searchOnvalue,
      dateFrom: fromdate,
      dateTo: todate,
      rejectionIndex: this.rejectionIndexvalue,
      denialCategory: this.denialcategoryNewvalue.join(','),
      encounterType: this.encountertypeNewvalue.join(','),
      block: this.blockNewValue.join(','),
      facility: this.facilityvalue.join(','),
      insurance: this.insuranceNewValue.join(',') || '',
      department: this.departmentNewValue.join(','),
      clinician: this.clinicianValue.join(','),
    };

    this.dataservice
      .get_Main_Home_Dashboard_Datasource(
        payloadParams.searchValue,
        payloadParams.dateFrom,
        payloadParams.dateTo,
        payloadParams.rejectionIndex,
        payloadParams.denialCategory,
        payloadParams.encounterType,
        payloadParams.block,
        payloadParams.facility,
        payloadParams.insurance,
        payloadParams.department,
        payloadParams.clinician,
      )
      .subscribe((response: any) => {
        const endTime = performance.now();
        const duration = ((endTime - startTime) / 1000).toFixed(2);

        if (response.flag === '1') {
          const cardData = response.summary;
          this.ClaimAmount = this.formatAmount(cardData.ClaimedAmount);
          this.remittedAmt = this.formatAmount(cardData.RemittedAmount);
          this.remittedPercnt = cardData.RemittedPercent;
          this.paidAmt = this.formatAmount(cardData.PaidAmount);
          this.paidPrcnt = cardData.PaidPercent;
          this.deniedAmt = this.formatAmount(cardData.RejectedAmount);
          this.deniedPrcnt = cardData.RejectedPercent;
          this.balanceAmt = this.formatAmount(cardData.BalanceAmount);
          this.balancePrcnt = cardData.BalancePercent;
          this.remittancePrcnt = cardData.RemittedPercent;
          this.rejectionPrcnt = cardData.RejectedPercent;

          this.RemittanceRejectionPercentDatasource = response.MonthWise;
          this.CaseTypeRejectionDataSource = response.CaseWise;
          this.DenialGroupdataSource = response.GroupWise;
          this.DenialCategoryRejectionDataSource = response.CategoryWise;
          this.BlockWiseRejectionDataSource = response.BlockWise;
          this.RejectionAccountabilityDataSource = response.AccountabilityWise;

          this.ToptenInsuranceRejectedDataSource = response.InsuranceWise.map(
            (insurance: any) => {
              if (!insurance.InsuranceShortName) {
                const nameParts = insurance.InsuranceName.split(' ');
                return {
                  ...insurance,
                  InsuranceShortName: nameParts.slice(0, 2).join(' '),
                };
              }
              return insurance;
            },
          );

          this.TopTenFacilityRejectedDataSource = response.FacilityWise;
          this.TopTenCodeRejectedDataSource = response.CodeWise;
          this.TopTenDepartmentWiseRejectedDataSource =
            response.DepartmentWise.map((item: any) => {
              const code = item.Code.trim();
              return {
                ...item,
                Department: `${item.Department} (${code})`,
              };
            });
          this.TopTenDoctorWiseRejectedDataSource = response.ClinicianWise.map(
            (clinician: any) => {
              if (!clinician.ClinicianShortName && clinician.ClinicianName) {
                const nameParts = clinician.ClinicianName.trim().split(/\s+/);
                clinician.ClinicianShortName = nameParts.slice(0, 2).join(' ');
              }
              return clinician;
            },
          );
        } else {
          notify(`${response.message}`, 'error', 3000);
        }

        this.logDashboardActivity(action, duration, payloadParams, 0);
        this.loadingVisible = false;
      });
  }

  //==================== Activity Log ====================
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
      dashboard: 'Denial Dashboard',
      duration,
      export: exportFlag,
      DenialParameter: payloadParams,
    };

    this.service.dashboard_activity_LogData(activityLogPayload).subscribe({
      next: () => console.log('Activity log saved with action:', action),
      error: (err) => console.error('Failed to save activity log', err),
    });
  }

  //==================== Apply Button ====================
  applyButtonClicked() {
    this.cachedExportResponse = null;
    this.cachedExportParamsKey = '';
    this.get_graph_DataSource(8); // Refreshed
  }

  onExportClick(e: any) {}

  //==================== Export to PDF ====================
  export() {
    this.exportLoadingVisible = true;

    const exportDiv1 = document.querySelector('.ExportDiv1') as HTMLElement;
    const exportDiv2 = document.querySelector('.ExportDiv2') as HTMLElement;
    const exportDiv3 = document.querySelector('.ExportDiv3') as HTMLElement;
    const exportDiv4 = document.querySelector('.ExportDiv4') as HTMLElement;
    const exportDiv5 = document.querySelector('.ExportDiv5') as HTMLElement;
    const exportDiv6 = document.querySelector('.ExportDiv6') as HTMLElement;
    const exportDiv7 = document.querySelector('.ExportDiv7') as HTMLElement;
    const reportName = 'Denial Dashboard';

    const start = performance.now();

    this.service
      .exportGraphData(reportName, [
        exportDiv1,
        exportDiv2,
        exportDiv3,
        exportDiv4,
        exportDiv5,
        exportDiv6,
        exportDiv7,
      ])
      .then(() => {
        this.exportLoadingVisible = false;
        const end = performance.now();
        const duration = ((end - start) / 1000).toFixed(2);

        const payloadParams = {
          searchValue: this.searchOnvalue,
          dateFrom: this.dateForm.fromdate,
          dateTo: this.dateForm.todate,
          rejectionIndex: this.rejectionIndexvalue,
          denialCategory: this.denialcategoryNewvalue.join(','),
          encounterType: this.encountertypeNewvalue.join(','),
          block: this.blockNewValue.join(','),
          facility: this.facilityvalue.join(','),
          insurance: this.insuranceNewValue.join(','),
          department: this.departmentNewValue.join(','),
        };

        this.logDashboardActivity(8, duration, payloadParams, 1); // Export
      })
      .catch((error) => {
        this.exportLoadingVisible = false;
        console.error('Export failed:', error);
      });
  }

  //==================== Export to Excel ====================
  exportExcel() {
    this.showGroups = false;
    this.exportLoadingVisible = true;

    const { fromdate, todate } = this.dateForm;

    this.dataservice
      .get_Denial_Dashboard_Export_Data(
        this.searchOnvalue,
        fromdate,
        todate,
        this.rejectionIndexvalue,
        this.denialcategoryNewvalue.join(','),
        this.encountertypeNewvalue.join(','),
        this.blockNewValue.join(','),
        this.facilityvalue.join(','),
        this.insuranceNewValue.join(','),
        this.departmentNewValue.join(','),
      )
      .subscribe((response: any) => {
        this.exportLoadingVisible = false;

        console.log("Denial export data ", response);

        if (response && response.ClaimData && response.DenialData) {
          this.cachedExportResponse = response;
          this.cachedExportParamsKey = this.getExportParamsKey();

          this.service.exportToExcel(
            response.ClaimData,
            response.DenialData,
            'ExportedDenialDashboardData',
            'Claim Summary',
            'Denial Data',
          );

          const payloadParams = {
            searchValue: this.searchOnvalue,
            dateFrom: fromdate,
            dateTo: todate,
            rejectionIndex: this.rejectionIndexvalue,
            denialCategory: this.denialcategoryNewvalue.join(','),
            encounterType: this.encountertypeNewvalue.join(','),
            block: this.blockNewValue.join(','),
            facility: this.facilityvalue.join(','),
            insurance: this.insuranceNewValue.join(','),
            department: this.departmentNewValue.join(','),
          };

          const duration = '0'; // Optional: add timing logic if needed
          this.logDashboardActivity(8, duration, payloadParams, 1); // Export
        } else {
          notify(`${response.message}`, 'error', 3000);
        }
      });
  }

  // ================= Graph Data Popup Handlers =================
  private getExportParamsKey(): string {
    const { fromdate, todate } = this.dateForm;
    return `${this.searchOnvalue}_${fromdate}_${todate}_${this.rejectionIndexvalue}_${this.denialcategoryNewvalue.join(',')}_${this.encountertypeNewvalue.join(',')}_${this.blockNewValue.join(',')}_${this.facilityvalue.join(',')}_${this.insuranceNewValue.join(',')}_${this.departmentNewValue.join(',')}`;
  }

  openGraphDataPopup(dataType: 'claimData' | 'denialData') {
    const now = Date.now();
    if (now - this.lastPopupOpenTime < 300) {
      return;
    }
    this.lastPopupOpenTime = now;

    this.gridPopupVisible = true;
    this.gridPopupFilterValue = null; // No filtering - show all data for all time

    if (dataType === 'claimData') {
      this.gridPopupTitle = 'Denial Dashboard - Claim Data';
      this.gridPopupExportFileName = 'Denial_Dashboard_Claim_Data';
    } else {
      this.gridPopupTitle = 'Denial Dashboard - All Data';
      this.gridPopupExportFileName = 'Denial_Dashboard_All_Data';
    }

    const currentKey = this.getExportParamsKey();

    // Instant Loading from cache if available
    if (this.cachedExportResponse && this.cachedExportParamsKey === currentKey) {
      this.gridPopupDataSource =
        dataType === 'claimData'
          ? (this.cachedExportResponse.ClaimData || [])
          : (this.cachedExportResponse.DenialData || []);
      return;
    }

    this.gridPopupLoading = true;
    this.gridPopupDataSource = [];

    const { fromdate, todate } = this.dateForm;

    this.dataservice
      .get_Denial_Dashboard_Export_Data(
        this.searchOnvalue,
        fromdate,
        todate,
        this.rejectionIndexvalue,
        this.denialcategoryNewvalue.join(','),
        this.encountertypeNewvalue.join(','),
        this.blockNewValue.join(','),
        this.facilityvalue.join(','),
        this.insuranceNewValue.join(','),
        this.departmentNewValue.join(','),
      )
      .subscribe({
        next: (response: any) => {
          this.gridPopupLoading = false;
          if (response && (response.ClaimData || response.DenialData)) {
            this.cachedExportResponse = response;
            this.cachedExportParamsKey = currentKey;
            this.gridPopupDataSource =
              dataType === 'claimData'
                ? (response.ClaimData || [])
                : (response.DenialData || []);
          } else {
            notify(response?.message || 'Failed to load details', 'error', 3000);
          }
        },
        error: (err: any) => {
          this.gridPopupLoading = false;
          console.error('Error fetching denial export data for popup:', err);
          notify('Error fetching details', 'error', 3000);
        },
      });
  }

  onChartPointClick(dataType: 'claimData' | 'denialData') {
    this.openGraphDataPopup(dataType);
  }

  onChartDblClick(dataType: 'claimData' | 'denialData') {
    this.openGraphDataPopup(dataType);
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
    DxDropDownButtonModule,
    DxPopupModule,
    PopupDatagridModule,
  ],
  declarations: [MainHomePageComponent],
  exports: [MainHomePageComponent],
})
export class MainHomePageModule {}
