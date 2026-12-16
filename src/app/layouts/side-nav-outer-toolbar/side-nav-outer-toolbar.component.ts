import { DxTabsModule } from 'devextreme-angular/ui/tabs';
import {
  Component,
  OnInit,
  OnDestroy,
  NgModule,
  Input,
  ViewChild,
} from '@angular/core';
import { DxTreeViewTypes } from 'devextreme-angular/ui/tree-view';
import { DxDrawerModule, DxDrawerTypes } from 'devextreme-angular/ui/drawer';
import { DxScrollViewComponent } from 'devextreme-angular/ui/scroll-view';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, ActivatedRoute, Params, NavigationEnd } from '@angular/router';
import { ScreenService, AppInfoService, DataService } from '../../services';
import { SideNavigationMenuModule, AppHeaderModule } from '../../components';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { Sales, SalesOrOpportunitiesByCategory } from 'src/app/types/analytics';
import { DxTabPanelModule } from 'devextreme-angular';
import { EmptyDashboardMessageModule } from '../../pages/empty-dashboard-message/empty-dashboard-message.component';

@Component({
    templateUrl: './side-nav-outer-toolbar.component.html',
    styleUrls: ['./side-nav-outer-toolbar.component.scss'],
    providers: [DataService],
    standalone: false
})
export class SideNavOuterToolbarComponent implements OnInit, OnDestroy {
  @ViewChild(DxScrollViewComponent, { static: true })
  scrollView!: DxScrollViewComponent;

  @Input()
  title!: string;

  selectedRoute = '';

  menuOpened!: boolean;

  temporaryMenuOpened = false;

  menuMode: DxDrawerTypes.OpenedStateMode = 'shrink';

  menuRevealMode: DxDrawerTypes.RevealMode = 'expand';

  minMenuSize = 0;
  currentUrl: any;
  segment: any;

  shaderEnabled = false;

  tabs: any;

  selectedIndex: any = 0;

  orientation: any = 'horizontal';

  routerSubscription: Subscription | undefined;

  screenSubscription: Subscription | undefined;

  private applyButtonSubscription: Subscription | undefined;
  userId: any;
  showHeadersDiv: boolean = false;
  currentRoute: any;
  tabdataavailable: boolean = false;

  public routesMap: { [key: string]: string } = {
    '2': '/Finance-Dashboard',
    '1': '/Main-Dashboard',
    '3': '/Auth-Dashboard-Production',
    '4': '/Auth-Dashboard-Operation',
    '6': '/Revenue-Dashboard',
    '7': '/Ceo-Dashboard',
    '8': '/E&M-Dashboard',
    '9': '/Footfall-Dashboard',
  };

  constructor(
    public service: DataService,
    private screen: ScreenService,
    private router: Router,
    public appInfo: AppInfoService,
    private route: ActivatedRoute
  ) {
    this.currentRoute = this.router.url;

    this.routerSubscription = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        const id = this.getDashboardIdFromUrl(event.urlAfterRedirects || event.url);
        if (id && this.tabs && this.tabs.length > 0) {
          const index = this.tabs.findIndex((tab: any) => String(tab.ID) === String(id));
          if (index !== -1) {
            this.selectedIndex = index;
          }
        }
      });
  }

  getDashboardIdFromUrl(url: string): string | null {
    if (!url) return null;
    const cleanUrl = url.split('?')[0];
    for (const key in this.routesMap) {
      if (cleanUrl.endsWith(this.routesMap[key]) || cleanUrl.includes(this.routesMap[key])) {
        return key;
      }
    }
    return null;
  }

  //=================== On Init Iunction =================
  ngOnInit() {
    this.on_Load_tab_data();
  }

  //================== Tab data fetching ===================
  on_Load_tab_data() {
    this.route.queryParams.subscribe((params: Params) => {
      this.tabdataavailable = true;
      const queryUserId = params['userId'];
      this.userId =
        queryUserId && queryUserId !== 'undefined' && queryUserId !== null
          ? queryUserId
          : sessionStorage.getItem('paramsid');

      if (this.userId) {
        sessionStorage.setItem('paramsid', this.userId);

        this.service.fetch_tab_Data_mainLayout().subscribe((response: any) => {
          if (response.flag === '1') {
            this.tabs = (response.dashboards || []).map((tab: any) => {
              const { icon, ...rest } = tab;
              return rest;
            });
            if (this.tabs.length > 0) {
              this.tabdataavailable = true;

              // Check if current page/URL already matches one of the dashboard tabs
              const currentUrl =
                this.router.url ||
                (typeof window !== 'undefined' ? window.location.hash : '') ||
                '';
              const matchedId = this.getDashboardIdFromUrl(currentUrl);

              if (matchedId) {
                const foundIndex = this.tabs.findIndex(
                  (tab: any) => String(tab.ID) === String(matchedId)
                );
                if (foundIndex !== -1) {
                  this.selectedIndex = foundIndex;
                  return; // Stay on the current page after reload!
                }
              }

              // Fallback to the first tab if not on any dashboard page
              this.selectedIndex = 0;
              this.navigateToDashboard(this.tabs[0].ID);
            } else {
              this.tabdataavailable = false;
            }
          }
        });
      }
    });

    const paramsId = sessionStorage.getItem('paramsid');
    const SessionID = sessionStorage.getItem('SessionID');

    // Call login if either is missing
    if (!paramsId || !SessionID) {
      const userName = this.userId;
      const password = '';
      if (userName) {
        this.service.dashboard_Params_Demo_Login(userName, password).subscribe({
          next: (res: any) => {
            console.log('Login API called');
            // Store SessionID if available
            if (res?.SessionID) {
              sessionStorage.setItem('SessionID', res.SessionID);
            }
          },
          error: (err) => console.error('Login API error:', err),
        });
      }
    }
  }

  navigateToDashboard(dashboardText: any) {
    for (const key in this.routesMap) {
      if (dashboardText == key) {
        this.router.navigate([this.routesMap[key]]);
        return;
      }
    }
    console.warn('No matching dashboard path found.');
  }

  //====================Tab Clicke Event====================
  onTabChanged(event: any) {
    const dashboardText: any = event.itemData.ID;
    this.navigateToDashboard(dashboardText);
  }
  //==========================================================
  getCurrentSegmentFromUrl(): string {
    // Get the current URL from the browser
    const currentUrl = window.location.href;
    // Split the URL by '/'
    const urlParts = currentUrl.split('/');
    // Find the last part of the URL
    const lastPart = urlParts[urlParts.length - 1];
    // Remove any query parameters
    const segment = lastPart.split('?')[0];
    return segment;
  }

  ngOnDestroy(): void {
    this.routerSubscription?.unsubscribe();
    this.screenSubscription?.unsubscribe();
    this.applyButtonSubscription?.unsubscribe();
  }

  updateDrawer() {
    const isXSmall = this.screen.sizes['screen-x-small'];
    const isLarge = this.screen.sizes['screen-large'];
    this.menuMode = isLarge ? 'shrink' : 'overlap';
    this.menuRevealMode = isXSmall ? 'slide' : 'expand';
    this.minMenuSize = isXSmall ? 0 : 48;
    this.shaderEnabled = !isLarge;
  }

  get hideMenuAfterNavigation() {
    return this.menuMode === 'overlap' || this.temporaryMenuOpened;
  }

  get showMenuAfterClick() {
    return !this.menuOpened;
  }

  navigationChanged(event: DxTreeViewTypes.ItemClickEvent) {
    const path = (event.itemData as any).path;
    const pointerEvent = event.event;
    if (path && this.menuOpened) {
      if (event.node?.selected) {
        pointerEvent?.preventDefault();
      } else {
        this.router.navigate([path]);
      }
      if (this.hideMenuAfterNavigation) {
        this.temporaryMenuOpened = false;
        this.menuOpened = false;
        pointerEvent?.stopPropagation();
      }
    } else {
      pointerEvent?.preventDefault();
    }
  }

  navigationClick() {
    if (this.showMenuAfterClick) {
      this.temporaryMenuOpened = true;
      this.menuOpened = true;
    }
  }
}

@NgModule({
  imports: [
    RouterModule,
    SideNavigationMenuModule,
    DxDrawerModule,
    AppHeaderModule,
    CommonModule,
    DxTabPanelModule,
    DxTabsModule,
    EmptyDashboardMessageModule,
  ],
  exports: [SideNavOuterToolbarComponent],
  declarations: [SideNavOuterToolbarComponent],
})
export class SideNavOuterToolbarModule {}
