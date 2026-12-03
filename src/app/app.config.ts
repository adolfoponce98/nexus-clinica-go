import { registerLocaleData } from '@angular/common';
import localeEsMx from '@angular/common/locales/es-MX';
import { LOCALE_ID } from '@angular/core';
import { SessionHttpInterceptor } from './auth/session-http.interceptor';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptorsFromDi, HTTP_INTERCEPTORS } from '@angular/common/http';
import { routes } from './app.routes';

// Importaciones directas del SDK modular de Firebase (sin @angular/fire)
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getMessaging } from 'firebase/messaging';
import { environment } from '../environments/environment';

registerLocaleData(localeEsMx, 'es-MX');

// Inicializar Firebase globalmente
const firebaseApp = initializeApp(environment.firebaseConfig);
const db = getFirestore(firebaseApp, environment.firestoreDatabaseId);
const messaging = getMessaging(firebaseApp);

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'es-MX' },
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptorsFromDi()),
    { provide: HTTP_INTERCEPTORS, useClass: SessionHttpInterceptor, multi: true },
    // Proveer las instancias directas para inyectarlas donde las necesites
    { provide: 'FIREBASE_APP', useValue: firebaseApp },
    { provide: 'FIRESTORE_DB', useValue: db },
    { provide: 'FIREBASE_MESSAGING', useValue: messaging },
  ],
};
