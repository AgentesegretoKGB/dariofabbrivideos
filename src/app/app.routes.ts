import { Routes } from '@angular/router';
import { CatalogComponent } from './catalog/catalog.component';
import { SourcesComponent } from './sources/sources.component';
import { MaterialsComponent } from './materials/materials.component';

export const routes: Routes = [
  { path: '', component: CatalogComponent },
  { path: 'sources', component: SourcesComponent },
  { path: 'materials', component: MaterialsComponent },
  {
    path: 'revisione',
    loadComponent: () => import('./review/review.component').then(m => m.ReviewComponent)
  },
  {
    path: 'trascrizioni',
    loadComponent: () => import('./transcripts/transcripts.component').then(m => m.TranscriptsComponent)
  },
  {
    path: 'mappe',
    loadComponent: () => import('./maps/maps.component').then(m => m.MapsComponent)
  },
  {
    path: 'mappe/:id',
    loadComponent: () => import('./maps/map-detail.component').then(m => m.MapDetailComponent)
  },
  {
    path: 'minigiochi',
    loadComponent: () => import('./minigames/minigames.component').then(m => m.MinigamesComponent)
  },
  {
    path: 'minigiochi/fiume',
    loadComponent: () => import('./minigames/fiume.component').then(m => m.FiumeComponent)
  },
  {
    path: 'minigiochi/previsioni',
    loadComponent: () => import('./minigames/predictions.component').then(m => m.PredictionsComponent)
  },
  {
    path: 'minigiochi/previsioni/:id',
    loadComponent: () => import('./minigames/prediction-event.component').then(m => m.PredictionEventComponent)
  },
  {
    path: 'video/:id',
    loadComponent: () => import('./video-actions/video-page.component').then(m => m.VideoPageComponent)
  },
  {
    path: 'lista/:id',
    loadComponent: () => import('./video-actions/list-page.component').then(m => m.ListPageComponent)
  },
  {
    path: 'privacy',
    loadComponent: () => import('./legal/privacy.component').then(m => m.PrivacyComponent)
  },
  {
    path: 'disiscriviti',
    loadComponent: () => import('./legal/unsubscribe.component').then(m => m.UnsubscribeComponent)
  },
  {
    path: 'calendario',
    loadComponent: () => import('./calendar/calendar.component').then(m => m.CalendarComponent)
  },
  {
    path: 'account',
    loadComponent: () => import('./account/account.component').then(m => m.AccountComponent)
  },
  { path: '**', redirectTo: '' },
];
