import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LEGAL_INFO } from './legal-info';

type LegalKind = 'impressum' | 'privacy';

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './legal-page.component.html',
  styleUrl: './legal-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LegalPageComponent {
  readonly kind: LegalKind = inject(ActivatedRoute).snapshot.data['kind'] ?? 'impressum';
  readonly info = LEGAL_INFO;
}
