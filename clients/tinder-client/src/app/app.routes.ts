import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { KeycloakService } from './core/services/keycloak.service';
import { isDemoMode } from './core/demo/demo-mode';

/** Where `/` sends a visitor: the public landing page or the app itself. */
export const rootRedirect = (): string => {
  // Keycloak's check-sso has already run in APP_INITIALIZER, so this is known here.
  // Demo tabs (and the design-preview build) go straight into the app too.
  const signedIn = inject(KeycloakService).isAuthenticated();
  return signedIn || isDemoMode() ? 'discover' : 'welcome';
};

export const routes: Routes = [
  {
    path: '',
    redirectTo: rootRedirect,
    pathMatch: 'full'
  },
  {
    path: 'welcome',
    title: 'Lunari: a dating app built as microservices',
    loadComponent: () => import('./features/landing/landing.component').then(m => m.LandingComponent)
  },
  {
    path: 'impressum',
    title: 'Impressum | Lunari',
    data: { kind: 'impressum' },
    loadComponent: () => import('./features/legal/legal-page.component').then(m => m.LegalPageComponent)
  },
  {
    path: 'datenschutz',
    title: 'Privacy policy | Lunari',
    data: { kind: 'privacy' },
    loadComponent: () => import('./features/legal/legal-page.component').then(m => m.LegalPageComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'location-permission',
    loadComponent: () => import('./features/location-permission/location-permission.component').then(m => m.LocationPermissionComponent)
  },
  {
    path: 'discover',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discover/discover.component').then(m => m.DiscoverComponent)
  },
  {
    path: 'matches',
    canActivate: [authGuard],
    loadComponent: () => import('./features/matches/matches.component').then(m => m.MatchesComponent)
  },
  {
    path: 'chat/:conversationId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/chat/chat.component').then(m => m.ChatComponent)
  },
  {
    path: 'likes',
    canActivate: [authGuard],
    loadComponent: () => import('./features/likes/likes.component').then(m => m.LikesComponent)
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent)
  },
  {
    path: 'profile/edit',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/edit/profile-edit.component').then(m => m.ProfileEditComponent)
  },
  {
    path: '**',
    redirectTo: 'discover'
  }
];
