import { Injectable } from '@angular/core';
import { Geolocation, Position } from '@capacitor/geolocation';
import { BehaviorSubject } from 'rxjs';

export interface UserCoordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
  isGps: boolean;
  cityName?: string;
}

@Injectable({
  providedIn: 'root'
})
export class LocationService {
  private currentCoordsSubject = new BehaviorSubject<UserCoordinates | null>(null);
  public currentCoords$ = this.currentCoordsSubject.asObservable();

  private isLocatingSubject = new BehaviorSubject<boolean>(false);
  public isLocating$ = this.isLocatingSubject.asObservable();

  private errorMessageSubject = new BehaviorSubject<string | null>(null);
  public errorMessage$ = this.errorMessageSubject.asObservable();

  constructor() {}

  async detectLocation(): Promise<UserCoordinates> {
    this.isLocatingSubject.next(true);
    this.errorMessageSubject.next(null);

    try {
      // 1. Check & Request Permissions
      const permStatus = await Geolocation.checkPermissions();
      if (permStatus.location !== 'granted') {
        const req = await Geolocation.requestPermissions();
        if (req.location !== 'granted') {
          throw new Error('Location permission was denied. Please select your city manually.');
        }
      }

      // 2. Fetch actual GPS coordinates
      const position: Position = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 5000
      });

      const coords: UserCoordinates = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        isGps: true
      };

      this.currentCoordsSubject.next(coords);
      this.isLocatingSubject.next(false);
      return coords;
    } catch (err: any) {
      console.warn('GPS detection failed or denied:', err);
      const msg = err.message || 'Unable to retrieve GPS position. Please choose a city below.';
      this.errorMessageSubject.next(msg);
      this.isLocatingSubject.next(false);
      throw new Error(msg);
    }
  }

  setManualCity(cityName: string, latitude: number, longitude: number): void {
    const coords: UserCoordinates = {
      latitude,
      longitude,
      isGps: false,
      cityName
    };
    this.currentCoordsSubject.next(coords);
    this.errorMessageSubject.next(null);
  }

  getCurrentCoords(): UserCoordinates | null {
    return this.currentCoordsSubject.value;
  }
}
