import { Component, OnInit, OnDestroy, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { LocationService, UserCoordinates } from '../../services/location.service';
import { Facility, FacilityCategory, CityLocation } from '../../models/facility.model';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-user-map',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-map.component.html',
  styleUrls: ['./user-map.component.css']
})
export class UserMapComponent implements OnInit, AfterViewInit, OnDestroy {
  private map!: L.Map;
  private markersLayer = L.layerGroup();
  private userLocationMarker?: L.Marker;
  private userAccuracyCircle?: L.Circle;

  // State
  currentUserCoords: UserCoordinates | null = null;
  facilities: Facility[] = [];
  categories: FacilityCategory[] = [];
  cities: CityLocation[] = [];
  selectedCategory = 0; // 0 for all
  selectedRadius = 10; // default 10 km
  selectedCity = 'Coimbatore'; // Default Tamil Nadu demo focus
  searchQuery = '';
  isLocating = false;
  isLoadingFacilities = false;
  errorMessage = '';

  // Expandable panel & Bottom Sheet
  isPanelExpanded = false;
  selectedFacility: Facility | null = null;
  showReviewModal = false;
  activeNavTab: 'map' | 'saved' | 'updates' | 'profile' = 'map';

  // Saved facilities
  savedFacilities: Facility[] = [];

  // Review Form
  newRating = 5;
  newCleanlinessRating = 5;
  newPrivacyRating = 5;
  newComment = '';
  isSubmittingReview = false;

  // Subscriptions
  private subs: Subscription[] = [];

  constructor(
    public authService: AuthService,
    private apiService: ApiService,
    private locationService: LocationService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // If not authenticated or not user, redirect
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/login']);
      return;
    }

    this.loadInitialData();

    this.subs.push(
      this.locationService.currentCoords$.subscribe((coords) => {
        if (coords) {
          this.currentUserCoords = coords;
          this.updateUserMarker();
          this.fetchNearbyFacilities();
        }
      }),
      this.locationService.isLocating$.subscribe((loc) => (this.isLocating = loc)),
      this.locationService.errorMessage$.subscribe((err) => {
        if (err) this.errorMessage = err;
      })
    );
  }

  ngAfterViewInit(): void {
    this.initMap();
    // Auto-detect GPS upon opening
    this.detectCurrentGpsLocation();
  }

  ngOnDestroy(): void {
    this.subs.forEach((s) => s.unsubscribe());
    if (this.map) {
      this.map.remove();
    }
  }

  private loadInitialData(): void {
    this.apiService.getCategories().subscribe({
      next: (cats) => (this.categories = cats),
      error: () => {}
    });

    this.apiService.getCities().subscribe({
      next: (cts) => (this.cities = cts),
      error: () => {}
    });
  }

  private initMap(): void {
    // Tamil Nadu default center (Coimbatore default coordinates: 11.0168, 76.9558)
    const initialLat = 11.0168;
    const initialLng = 76.9558;

    this.map = L.map('leaflet-map', {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: false // Custom controls positioned for mobile
    });

    // OpenStreetMap free tile layer (No Google Maps API key / billing required)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors | SheCare'
    }).addTo(this.map);

    this.markersLayer.addTo(this.map);
  }

  async detectCurrentGpsLocation(): Promise<void> {
    this.errorMessage = '';
    try {
      const coords = await this.locationService.detectLocation();
      if (this.map) {
        this.map.setView([coords.latitude, coords.longitude], 14);
      }
    } catch (err: any) {
      console.warn('GPS fallback to Coimbatore:', err);
      // Fallback to selected city
      this.selectCity(this.selectedCity);
    }
  }

  private updateUserMarker(): void {
    if (!this.map || !this.currentUserCoords) return;

    const { latitude, longitude, accuracy, isGps } = this.currentUserCoords;

    if (this.userLocationMarker) {
      this.userLocationMarker.setLatLng([latitude, longitude]);
    } else {
      const userIcon = L.divIcon({
        className: 'user-gps-marker',
        html: `
          <div class="user-pulse-ring"></div>
          <div class="user-center-dot">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="#FFFFFF">
              <circle cx="12" cy="12" r="6"/>
            </svg>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      this.userLocationMarker = L.marker([latitude, longitude], { icon: userIcon })
        .addTo(this.map)
        .bindPopup(isGps ? '📍 Your Current Location' : `📍 Selected City (${this.selectedCity})`);
    }

    if (accuracy && isGps) {
      if (this.userAccuracyCircle) {
        this.userAccuracyCircle.setLatLng([latitude, longitude]);
        this.userAccuracyCircle.setRadius(accuracy);
      } else {
        this.userAccuracyCircle = L.circle([latitude, longitude], {
          radius: accuracy,
          color: '#E91E63',
          weight: 1,
          fillColor: '#F472B6',
          fillOpacity: 0.12
        }).addTo(this.map);
      }
    }
  }

  fetchNearbyFacilities(): void {
    if (!this.currentUserCoords) return;

    this.isLoadingFacilities = true;
    this.apiService
      .getNearbyFacilities({
        lat: this.currentUserCoords.latitude,
        lng: this.currentUserCoords.longitude,
        radius: this.selectedRadius,
        category: this.selectedCategory,
        search: this.searchQuery.trim() || undefined
      })
      .subscribe({
        next: (res) => {
          this.isLoadingFacilities = false;
          this.facilities = res.facilities;
          this.renderFacilityMarkers();
        },
        error: (err) => {
          this.isLoadingFacilities = false;
          console.error('Failed to load facilities:', err);
        }
      });
  }

  private renderFacilityMarkers(): void {
    this.markersLayer.clearLayers();

    this.facilities.forEach((facility) => {
      // Determine marker color and icon
      const isDemo = facility.isDemo;
      const categoryIcon = this.getCategoryEmoji(facility.categoryCode || '');

      const markerHtml = `
        <div class="facility-pin ${isDemo ? 'demo-marker' : 'real-marker'}">
          <div class="pin-head">
            <span class="pin-icon">${categoryIcon}</span>
          </div>
          <div class="pin-tip"></div>
          ${isDemo ? '<span class="demo-tag">DEMO</span>' : '<span class="verified-tag">✓</span>'}
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-facility-divicon',
        html: markerHtml,
        iconSize: [36, 42],
        iconAnchor: [18, 42],
        popupAnchor: [0, -36]
      });

      const marker = L.marker([facility.latitude, facility.longitude], { icon: customIcon });

      marker.on('click', () => {
        this.openFacilityDetail(facility);
      });

      this.markersLayer.addLayer(marker);
    });
  }

  getCategoryEmoji(code: string): string {
    switch (code) {
      case 'restroom':
        return '🚻';
      case 'products':
        return '📦';
      case 'water':
        return '💧';
      case 'hygiene':
        return '✨';
      case 'disposal':
        return '🗑️';
      case 'healthcare':
        return '🩺';
      case 'support':
        return '🤝';
      default:
        return '🌸';
    }
  }

  getServiceStatusBadgeClass(status: string): string {
    switch (status) {
      case 'Available':
        return 'badge-available';
      case 'Unavailable':
        return 'badge-unavailable';
      case 'Temporarily Unavailable':
        return 'badge-temp-unavail';
      case 'Under Maintenance':
        return 'badge-maintenance';
      default:
        return 'badge-unknown';
    }
  }

  // Filter & Radius handlers
  onCategoryFilter(catId: number): void {
    this.selectedCategory = catId;
    this.fetchNearbyFacilities();
  }

  onRadiusChange(radius: number): void {
    this.selectedRadius = radius;
    this.fetchNearbyFacilities();
  }

  onSearchChange(): void {
    this.fetchNearbyFacilities();
  }

  selectCity(cityName: string): void {
    this.selectedCity = cityName;
    const match = this.cities.find((c) => c.name.toLowerCase() === cityName.toLowerCase());
    if (match) {
      this.locationService.setManualCity(match.name, match.latitude, match.longitude);
      if (this.map) {
        this.map.setView([match.latitude, match.longitude], 13);
      }
    } else {
      // Known fallback coords
      const tamilNaduDefaults: { [key: string]: [number, number] } = {
        Coimbatore: [11.0168, 76.9558],
        Chennai: [13.0827, 80.2707],
        Madurai: [9.9252, 78.1198],
        Salem: [11.6643, 78.1460],
        Tiruppur: [11.1085, 77.3411],
        Erode: [11.3410, 77.7172],
        Tiruchirappalli: [10.7905, 78.7047],
        Vellore: [12.9165, 79.1325],
        Thanjavur: [10.7870, 79.1378],
        Tirunelveli: [8.7139, 77.7567]
      };
      const coords = tamilNaduDefaults[cityName] || [11.0168, 76.9558];
      this.locationService.setManualCity(cityName, coords[0], coords[1]);
      if (this.map) {
        this.map.setView(coords, 13);
      }
    }
  }

  // Map Controls
  zoomIn(): void {
    if (this.map) this.map.zoomIn();
  }

  zoomOut(): void {
    if (this.map) this.map.zoomOut();
  }

  recenterUser(): void {
    if (this.currentUserCoords && this.map) {
      this.map.setView([this.currentUserCoords.latitude, this.currentUserCoords.longitude], 14);
    } else {
      this.detectCurrentGpsLocation();
    }
  }

  // Bottom Sheet & Facility Details
  openFacilityDetail(facility: Facility): void {
    // Fetch full details including reviews & services
    this.apiService.getFacilityDetail(facility.id).subscribe({
      next: (full) => {
        full.distanceKm = facility.distanceKm;
        this.selectedFacility = full;
      },
      error: () => {
        this.selectedFacility = facility;
      }
    });
  }

  closeFacilityDetail(): void {
    this.selectedFacility = null;
  }

  togglePanelExpand(): void {
    this.isPanelExpanded = !this.isPanelExpanded;
  }

  // Actions
  openDirections(facility: Facility): void {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${facility.latitude},${facility.longitude}`;
    window.open(url, '_blank');
  }

  toggleSave(facility: Facility): void {
    this.apiService.toggleSaveFacility(facility.id).subscribe({
      next: () => {
        this.loadSavedFacilities();
      }
    });
  }

  openWriteReviewModal(): void {
    this.showReviewModal = true;
    this.newRating = 5;
    this.newComment = '';
  }

  closeWriteReviewModal(): void {
    this.showReviewModal = false;
  }

  submitReview(): void {
    if (!this.selectedFacility) return;
    this.isSubmittingReview = true;
    this.apiService
      .submitReview(this.selectedFacility.id, {
        rating: this.newRating,
        cleanlinessRating: this.newCleanlinessRating,
        privacyRating: this.newPrivacyRating,
        comment: this.newComment
      })
      .subscribe({
        next: () => {
          this.isSubmittingReview = false;
          this.closeWriteReviewModal();
          // Reload facility details
          this.openFacilityDetail(this.selectedFacility!);
        },
        error: () => {
          this.isSubmittingReview = false;
        }
      });
  }

  // Navigation Tab Switching
  setNavTab(tab: 'map' | 'saved' | 'updates' | 'profile'): void {
    this.activeNavTab = tab;
    if (tab === 'saved') {
      this.loadSavedFacilities();
    }
  }

  private loadSavedFacilities(): void {
    this.apiService.getSavedFacilities().subscribe({
      next: (saved) => (this.savedFacilities = saved),
      error: () => {}
    });
  }

  formatDate(dateStr?: string): string {
    if (!dateStr) return 'Recently';
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return dateStr;
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
