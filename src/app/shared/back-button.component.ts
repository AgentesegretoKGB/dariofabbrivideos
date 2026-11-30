import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from './icon.component';

/** Pulsante rotondo con la freccia «torna indietro» (senza scritta). Uso: <app-back to="/minigiochi" label="Torna ai minigiochi" /> */
@Component({
  selector: 'app-back',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `<a class="app-backbtn" [routerLink]="to()" [attr.aria-label]="label()" [title]="label()"><app-icon name="indietro" [size]="22" [stroke]="2.4" /></a>`,
  styles: [`:host { display: block; }`]
})
export class BackButtonComponent {
  to = input.required<string>();
  label = input('Torna indietro');
}
