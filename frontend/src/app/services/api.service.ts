import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, firstValueFrom, timeout, catchError, of } from 'rxjs';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { Facility, FacilityCategory, CityLocation } from '../models/facility.model';

export type ConnectionMode = 'pc' | 'lan' | 'usb';

export interface ConnectionState {
  connected: boolean;
  checking: boolean;
  mode: ConnectionMode;
  ip: string;
  port: string;
  url: string;
  serverInfo?: any;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private mode: ConnectionMode = 'lan';
  private ip = '10.77.17.203';
  private port = '3000';
  private baseUrl = 'http://10.77.17.203:3000/api';

  private connectionStateSubject = new BehaviorSubject<ConnectionState>({
    connected: false,
    checking: false,
    mode: 'lan',
    ip: '10.77.17.203',
    port: '3000',
    url: 'http://10.77.17.203:3000/api'
  });
  public connectionState$ = this.connectionStateSubject.asObservable();

  constructor(private http: HttpClient) {
    this.initializeConnection();
  }

  /**
   * Load saved connection settings from Capacitor Preferences or localStorage
   */
  async initializeConnection(): Promise<void> {
    try {
      const savedMode = await this.getStorageItem('shecare_backend_mode');
      const savedIp = await this.getStorageItem('shecare_backend_ip');
      const savedPort = await this.getStorageItem('shecare_backend_port');
      const savedUrl = await this.getStorageItem('shecare_backend_url');

      if (savedMode) {
        this.mode = savedMode as ConnectionMode;
      } else {
        // Default to LAN mode on native Android for seamless laptop Wi-Fi connectivity
        this.mode = Capacitor.isNativePlatform() ? 'lan' : 'pc';
      }

      this.ip = savedIp || '10.77.17.203';
      this.port = savedPort || '3000';

      if (savedUrl) {
        this.baseUrl = savedUrl;
      } else {
        this.baseUrl = this.computeUrlForMode(this.mode, this.ip, this.port);
      }

      this.updateState({
        mode: this.mode,
        ip: this.ip,
        port: this.port,
        url: this.baseUrl
      });

      // Automatically test connection upon startup
      await this.checkHealth();
    } catch (err) {
      console.warn('Preferences initialization fallback:', err);
      this.mode = Capacitor.isNativePlatform() ? 'lan' : 'pc';
      this.ip = '10.77.17.203';
      this.port = '3000';
      this.baseUrl = this.computeUrlForMode(this.mode, this.ip, this.port);
      await this.checkHealth();
    }
  }

  private computeUrlForMode(mode: ConnectionMode, ip: string, port: string): string {
    const p = port.trim() || '3000';
    if (mode === 'pc') {
      if (Capacitor.isNativePlatform()) {
        // Android Emulator loopback alias
        return `http://10.0.2.2:${p}/api`;
      }
      // Web / desktop browser
      return `http://localhost:${p}/api`;
    } else if (mode === 'lan') {
      const cleanIp = ip.trim() || '10.77.17.203';
      return `http://${cleanIp}:${p}/api`;
    } else if (mode === 'usb') {
      // ADB reverse port forwarding to device loopback
      return `http://127.0.0.1:${p}/api`;
    }
    return `http://localhost:${p}/api`;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public getCurrentState(): ConnectionState {
    return this.connectionStateSubject.value;
  }

  /**
   * Test health check against a candidate API base URL or current base URL
   */
  async testConnection(targetApiUrl?: string): Promise<{ success: boolean; data?: any; error?: string }> {
    const url = targetApiUrl
      ? targetApiUrl.endsWith('/api')
        ? targetApiUrl
        : `${targetApiUrl}/api`
      : this.baseUrl;

    const healthEndpoint = `${url}/health`;

    try {
      const res: any = await firstValueFrom(
        this.http.get(healthEndpoint).pipe(
          timeout(6000), // 6-second timeout for responsive mobile feedback
          catchError((err) => {
            let errorMsg = 'Cannot reach backend server.';
            if (err.name === 'TimeoutError') {
              errorMsg = 'Connection timed out (6s). Check IP address and Wi-Fi network.';
            } else if (err.status === 0) {
              errorMsg = 'Network error / connection refused. Ensure backend is running and cleartext traffic is permitted.';
            } else if (err.error?.message) {
              errorMsg = err.error.message;
            }
            return of({ error: errorMsg });
          })
        )
      );

      if (res && res.status === 'ok') {
        return { success: true, data: res };
      } else if (res && res.error) {
        return { success: false, error: res.error };
      } else {
        return { success: false, error: 'Unexpected response from server.' };
      }
    } catch (e: any) {
      return { success: false, error: e.message || 'Connection test failed.' };
    }
  }

  /**
   * Save settings, update API baseUrl, and persist using Preferences
   */
  async saveConnectionSettings(
    mode: ConnectionMode,
    ip: string,
    port: string
  ): Promise<{ success: boolean; error?: string }> {
    const newUrl = this.computeUrlForMode(mode, ip, port);

    this.updateState({ checking: true });
    const result = await this.testConnection(newUrl);

    if (result.success) {
      this.mode = mode;
      this.ip = ip.trim();
      this.port = port.trim();
      this.baseUrl = newUrl;

      await this.setStorageItem('shecare_backend_mode', this.mode);
      await this.setStorageItem('shecare_backend_ip', this.ip);
      await this.setStorageItem('shecare_backend_port', this.port);
      await this.setStorageItem('shecare_backend_url', this.baseUrl);

      this.updateState({
        connected: true,
        checking: false,
        mode: this.mode,
        ip: this.ip,
        port: this.port,
        url: this.baseUrl,
        serverInfo: result.data,
        error: undefined
      });

      return { success: true };
    } else {
      this.updateState({
        connected: false,
        checking: false,
        error: result.error
      });
      return { success: false, error: result.error };
    }
  }

  /**
   * Quick health check on demand
   */
  async checkHealth(): Promise<boolean> {
    this.updateState({ checking: true });
    const result = await this.testConnection();

    if (result.success) {
      this.updateState({
        connected: true,
        checking: false,
        serverInfo: result.data,
        error: undefined
      });
      return true;
    } else {
      this.updateState({
        connected: false,
        checking: false,
        error: result.error
      });
      return false;
    }
  }

  private updateState(partial: Partial<ConnectionState>): void {
    const current = this.connectionStateSubject.value;
    this.connectionStateSubject.next({ ...current, ...partial });
  }

  private async getStorageItem(key: string): Promise<string | null> {
    try {
      const { value } = await Preferences.get({ key });
      if (value !== null) return value;
    } catch {}
    return localStorage.getItem(key);
  }

  private async setStorageItem(key: string, value: string): Promise<void> {
    try {
      await Preferences.set({ key, value });
    } catch {}
    localStorage.setItem(key, value);
  }

  private getAuthHeaders(): HttpHeaders {
    const token = localStorage.getItem('shecare_token');
    return new HttpHeaders({
      Authorization: token ? `Bearer ${token}` : ''
    });
  }

  // --- API Methods using dynamically resolved this.baseUrl ---

  getCategories(): Observable<FacilityCategory[]> {
    return this.http.get<FacilityCategory[]>(`${this.baseUrl}/facilities/categories`);
  }

  getServices(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/facilities/services`);
  }

  getCities(): Observable<CityLocation[]> {
    return this.http.get<CityLocation[]>(`${this.baseUrl}/facilities/cities`);
  }

  getNearbyFacilities(params: {
    lat?: number;
    lng?: number;
    radius?: number;
    category?: number;
    city?: string;
    search?: string;
  }): Observable<{ count: number; radiusKm: number; userLocation: any; facilities: Facility[] }> {
    let httpParams = new HttpParams();
    if (params.lat !== undefined && !isNaN(params.lat)) httpParams = httpParams.set('lat', params.lat.toString());
    if (params.lng !== undefined && !isNaN(params.lng)) httpParams = httpParams.set('lng', params.lng.toString());
    if (params.radius !== undefined) httpParams = httpParams.set('radius', params.radius.toString());
    if (params.category !== undefined && params.category > 0) httpParams = httpParams.set('category', params.category.toString());
    if (params.city) httpParams = httpParams.set('city', params.city);
    if (params.search) httpParams = httpParams.set('search', params.search);

    return this.http.get<{ count: number; radiusKm: number; userLocation: any; facilities: Facility[] }>(
      `${this.baseUrl}/facilities/nearby`,
      { params: httpParams }
    );
  }

  getFacilityDetail(id: number): Observable<Facility> {
    return this.http.get<Facility>(`${this.baseUrl}/facilities/${id}`);
  }

  submitReview(facilityId: number, data: { rating: number; comment?: string; cleanlinessRating?: number; privacyRating?: number }): Observable<any> {
    return this.http.post(`${this.baseUrl}/facilities/${facilityId}/reviews`, data, {
      headers: this.getAuthHeaders()
    });
  }

  toggleSaveFacility(facilityId: number): Observable<{ saved: boolean; message: string }> {
    return this.http.post<{ saved: boolean; message: string }>(
      `${this.baseUrl}/facilities/${facilityId}/save`,
      {},
      { headers: this.getAuthHeaders() }
    );
  }

  getSavedFacilities(): Observable<Facility[]> {
    return this.http.get<Facility[]>(`${this.baseUrl}/facilities/saved/list`, {
      headers: this.getAuthHeaders()
    });
  }

  reportFacility(facilityId: number, data: { issueType: string; description: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/facilities/${facilityId}/report`, data, {
      headers: this.getAuthHeaders()
    });
  }

  getOwnerFacilities(): Observable<Facility[]> {
    return this.http.get<Facility[]>(`${this.baseUrl}/owner/facilities`, {
      headers: this.getAuthHeaders()
    });
  }

  addFacility(formData: FormData): Observable<any> {
    return this.http.post(`${this.baseUrl}/owner/facilities`, formData, {
      headers: this.getAuthHeaders()
    });
  }

  updateServiceAvailability(facilityId: number, updates: { serviceId: number; status: string }[]): Observable<any> {
    return this.http.put(
      `${this.baseUrl}/owner/facilities/${facilityId}/availability`,
      { updates },
      { headers: this.getAuthHeaders() }
    );
  }

  getPendingFacilities(): Observable<Facility[]> {
    return this.http.get<Facility[]>(`${this.baseUrl}/admin/pending-facilities`, {
      headers: this.getAuthHeaders()
    });
  }

  approveFacility(id: number): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/admin/facilities/${id}/approve`,
      {},
      { headers: this.getAuthHeaders() }
    );
  }

  rejectFacility(id: number, reason: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/admin/facilities/${id}/reject`,
      { reason },
      { headers: this.getAuthHeaders() }
    );
  }

  getApprovedFacilities(): Observable<Facility[]> {
    return this.http.get<Facility[]>(`${this.baseUrl}/admin/approved-facilities`, {
      headers: this.getAuthHeaders()
    });
  }

  getFacilityOwners(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/admin/owners`, {
      headers: this.getAuthHeaders()
    });
  }

  getReports(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/admin/reports`, {
      headers: this.getAuthHeaders()
    });
  }

  getAuditLogs(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/admin/audit-logs`, {
      headers: this.getAuthHeaders()
    });
  }
}
