import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { KeycloakService } from '../../core/services/keycloak.service';
import { enterDemoMode } from '../../core/demo/demo-mode';

type DecisionId = 'outbox' | 'cqrs' | 'mtls';

interface Decision {
  id: DecisionId;
  label: string;
  title: string;
  failure: string;
  shipped: string;
  cost: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingComponent {
  private readonly keycloak = inject(KeycloakService);
  private readonly router = inject(Router);

  readonly repoUrl = 'https://github.com/Misyk8925/tinder-clone';
  readonly decisionsUrl = 'https://github.com/Misyk8925/tinder-clone/blob/main/docs/demo/decisions.md';

  readonly features = [
    { img: 'likes', title: 'Likes you', text: 'See who already swiped right on you.' },
    { img: 'matches', title: 'Messages', text: 'Every mutual like opens a live chat.' },
    { img: 'profile', title: 'Your profile', text: 'Photos, prompts, hobbies and a premium tier.' },
  ];

  readonly swipePath = [
    { service: 'Gateway', detail: 'Checks the Keycloak JWT and applies per-role rate limits.' },
    { service: 'Swipes (Go)', detail: 'Stores the swipe and its outbox row in one transaction.' },
    { service: 'Consumer', detail: 'Reads the outbox from Kafka and spots the mutual like.' },
    { service: 'Match', detail: 'Opens the conversation and pushes it over WebSocket.' },
  ];

  readonly decisions: Decision[] = [
    {
      id: 'outbox',
      label: 'Transactional outbox',
      title: 'A mutual like is never lost',
      failure: 'A swipe commits in Postgres, then the process dies before Kafka hears about it.',
      shipped: 'The swipe and its outbox row commit together. A batch publisher retries and dead-letters.',
      cost: 'At-least-once delivery, so every consumer is idempotent.',
    },
    {
      id: 'cqrs',
      label: 'CQRS deck',
      title: 'Discover never waits on a rebuild',
      failure: 'Joining profiles, location and swipe history on every deck request.',
      shipped: 'Deck builds ranked decks into Redis. Deck Read, in Quarkus, only serves them.',
      cost: 'An extra hop and a second Redis, plus an honest 202 while a deck builds.',
    },
    {
      id: 'mtls',
      label: 'Split trust',
      title: 'User tokens stay at the edge',
      failure: 'One JWT on every port treats a user request like internal fan-out.',
      shipped: 'Browsers reach only the gateway. Services talk to each other over mTLS.',
      cost: 'Certificates and issuer URLs to operate.',
    },
  ];

  readonly active = signal<DecisionId>('outbox');

  readonly stack = [
    { name: 'Deck and Deck Read', tech: 'Spring Boot, Quarkus, Redis', role: 'Ranked decks built async, served CQRS-style' },
    { name: 'Profiles and Location', tech: 'Spring Boot, Go, PostGIS', role: 'Profile data and geo queries' },
    { name: 'Photos', tech: 'FastAPI, S3', role: 'Uploads and image variants' },
    { name: 'Sign-in', tech: 'Keycloak, Google', role: 'Email or Google account; one JWT, checked at the gateway' },
    { name: 'Subscriptions', tech: 'Stripe Checkout, webhooks, gRPC', role: 'Webhook events stored before processing; premium granted to Profiles' },
  ];

  current(): Decision {
    return this.decisions.find(d => d.id === this.active()) ?? this.decisions[0];
  }

  /** Arrow keys move between tabs, as the ARIA tabs pattern expects. */
  onTabKey(event: KeyboardEvent): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const i = this.decisions.findIndex(d => d.id === this.active());
    const next = this.decisions[(i + step + this.decisions.length) % this.decisions.length];
    this.active.set(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }

  /** Demo data lives in this tab only; nothing is sent to the backend. */
  tryDemo(): void {
    enterDemoMode();
    void this.router.navigateByUrl('/discover');
  }

  signIn(): void {
    this.keycloak.login();
  }
}
