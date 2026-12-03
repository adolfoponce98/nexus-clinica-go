import { LucideAngularModule, Users, Building2, Stethoscope, ArrowUpRight } from 'lucide-angular';
import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BillingService, UsageModule } from './billing.service';
@Component({
  selector: 'app-plan-usage',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  template: `@if (
      officeUpgrade() && (module() === 'offices' || module() === 'patients') && !billing.active()
    ) {
      <aside
        class="office-upgrade"
        aria-live="polite"
        [attr.aria-label]="'Uso y capacidad de ' + labels[module()]"
      >
        <div class="upgrade-heading">
          <span class="upgrade-icon"
            ><lucide-icon [img]="moduleIcons[module()]" [size]="19"
          /></span>
          <div class="upgrade-title">
            <strong>Tus consultorios</strong
            ><span>{{
              billing.state() ? 'Plan gratuito · toda la cuenta' : 'Consultando disponibilidad'
            }}</span>
          </div>
          @if (billing.state()) {
            <span class="upgrade-count"
              ><b>{{ billing.state()!.usage[module()] }}</b> / {{ limits[module()] }}</span
            >
          }
        </div>
        @if (billing.state()) {
          <div
            class="upgrade-meter"
            role="progressbar"
            [attr.aria-label]="labels[module()] + ' utilizados del plan gratuito'"
            aria-valuemin="0"
            aria-valuemax="100"
            [attr.aria-valuenow]="officeUsagePercent"
          >
            <span [style.width.%]="officeUsagePercent"></span>
          </div>
          <a
            class="upgrade-link"
            routerLink="/planes"
            [title]="
              module() === 'patients'
                ? 'Con una suscripción, amplía tu capacidad para registrar pacientes y organizar sus expedientes.'
                : 'Con una suscripción, agrega más consultorios y organiza agendas y pacientes por ubicación.'
            "
            >{{
              module() === 'patients'
                ? 'Más pacientes con un plan'
                : 'Más consultorios con un plan'
            }}<lucide-icon [img]="arrow" [size]="13"
          /></a>
        } @else if (billing.error()) {
          <p>No pudimos consultar tu plan.</p>
          <button type="button" (click)="billing.refresh()">Reintentar</button>
        } @else {
          <p>Estamos consultando el consumo de tu cuenta…</p>
        }
      </aside>
    } @else if (compact()) {
      <aside class="compact-usage" aria-live="polite">
        <span class="compact-icon"><lucide-icon [img]="moduleIcons[module()]" [size]="18" /></span>
        <div>
          <strong>{{ labels[module()] }}</strong
          ><span>
            @if (billing.state()) {
              {{ billing.active() ? billing.state()?.planName : 'FREE' }} ·
              <b
                >{{ billing.state()!.usage[module()] }} /
                {{
                  billing.active()
                    ? (billing.state()!.limits[module()] ?? 'Sin límite')
                    : limits[module()]
                }}</b
              >
              usados
            } @else {
              {{ billing.error() ? 'Consumo no disponible' : 'Consultando consumo…' }}
            }
          </span>
        </div>
        @if (billing.error()) {
          <button type="button" (click)="billing.refresh()">Reintentar</button>
        } @else if (!billing.active()) {
          <a routerLink="/planes" aria-label="Ver planes"
            ><lucide-icon [img]="arrow" [size]="16"
          /></a>
        }
      </aside>
    } @else {
      <aside class="usage" aria-live="polite">
        <span class="badge">{{ billing.active() ? billing.state()?.planName : 'FREE' }}</span>
        <div>
          <strong>{{ labels[module()] }}</strong>
          @if (billing.state()) {
            <span>
              {{ billing.state()!.usage[module()] }} /
              {{
                billing.active()
                  ? (billing.state()!.limits[module()] ?? 'Sin límite')
                  : limits[module()]
              }}
              usados en toda la cuenta</span
            >
          } @else {
            <span>{{
              billing.error() ? 'No se pudo consultar el consumo.' : 'Consultando consumo…'
            }}</span>
          }
        </div>
        @if (!billing.active()) {
          <a routerLink="/planes">Ver planes ↗</a>
        }
        @if (billing.error()) {
          <button type="button" (click)="billing.refresh()">Reintentar</button>
        }
      </aside>
    }`,
  styles: [
    `
      .office-upgrade {
        width: min(100%, 240px);
        box-sizing: border-box;
        padding: 10px 12px;
        border: 1px solid var(--border-color);
        border-radius: 18px;
        background: linear-gradient(120deg, #3862d108, #338c8e0a), var(--bg-secondary);
        color: var(--text-main);
      }
      .upgrade-heading {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .upgrade-icon {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 11px;
        color: white;
        background: var(--brand-gradient);
        flex-shrink: 0;
      }
      .upgrade-title {
        min-width: 0;
        flex: 1;
      }
      .upgrade-title strong {
        display: block;
        font-size: 12px;
      }
      .upgrade-title > span {
        display: block;
        font-size: 9px;
        color: var(--text-muted);
        margin-top: 3px;
      }
      .upgrade-count {
        padding: 6px 9px;
        border-radius: 10px;
        background: var(--bg-primary);
        font-size: 11px;
        white-space: nowrap;
        border: 1px solid var(--border-color);
      }
      .upgrade-count b {
        color: var(--accent-color);
        font-size: 15px;
      }
      .upgrade-meter {
        height: 4px;
        border-radius: 8px;
        overflow: hidden;
        background: var(--border-color);
        margin-top: 11px;
      }
      .upgrade-meter > span {
        display: block;
        height: 100%;
        background: var(--brand-gradient);
        border-radius: inherit;
      }
      .office-upgrade p {
        font-size: 10px;
        line-height: 1.6;
        color: var(--text-muted);
        margin: 9px 0;
      }
      .office-upgrade .upgrade-link {
        margin-top: 7px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        color: var(--accent-color);
        font-size: 11px;
        font-weight: 800;
        text-decoration: none;
      }
      .upgrade-link:hover {
        text-decoration: underline;
      }
      .upgrade-link:focus-visible {
        outline: 2px solid var(--accent-color);
        outline-offset: 4px;
        border-radius: 3px;
      }
      .usage {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 12px;
        padding: 14px 18px;
        border: 1px solid var(--border-color);
        border-radius: 18px;
        background: var(--bg-secondary);
        color: var(--text-main);
        margin: 0 0 20px;
        font-size: 12px;
      }
      .badge {
        padding: 6px 10px;
        background: #0ea5e91a;
        color: #0284c7;
        border-radius: 10px;
        font-weight: 800;
      }
      .usage div {
        flex: 1;
      }
      .usage span:not(.badge) {
        display: block;
        color: var(--text-muted);
        margin-top: 3px;
      }
      a,
      button {
        color: #0284c7;
        font-weight: 700;
      }
      .compact-usage {
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: 310px;
        padding: 11px 13px;
        border: 1px solid var(--border-color, #e2e8f0);
        border-radius: 15px;
        background: var(--bg-primary, #f8fafc);
        color: var(--text-main, #172033);
      }
      .compact-icon {
        display: grid;
        place-items: center;
        width: 35px;
        height: 35px;
        border-radius: 11px;
        background: #3b82f610;
        color: #458ac8;
        flex-shrink: 0;
      }
      .compact-usage > div {
        min-width: 0;
      }
      .compact-usage strong {
        font-size: 11px;
        display: block;
      }
      .compact-usage div > span {
        display: block;
        font-size: 9px;
        line-height: 1.7;
        color: var(--text-muted, #64748b);
        margin-top: 3px;
      }
      .compact-usage b {
        color: #458ac8;
        font-weight: 750;
      }
      .compact-usage a {
        display: grid;
        place-items: center;
        padding: 7px;
        border-radius: 9px;
        color: #458ac8;
        background: #3b82f60a;
      }
      .compact-usage button {
        font-size: 9px;
      }
      :host {
        display: block;
      }
    `,
  ],
})
export class PlanUsageComponent {
  readonly compact = input(false);
  readonly officeUpgrade = input(false);
  get officeUsagePercent(): number {
    return Math.max(
      0,
      Math.min(
        100,
        ((this.billing.state()?.usage[this.module()] || 0) / this.limits[this.module()]) * 100,
      ),
    );
  }
  readonly moduleIcons = {
    patients: Users,
    offices: Building2,
    services: Stethoscope,
    employees: Users,
  };
  readonly arrow = ArrowUpRight;
  readonly billing = inject(BillingService);
  readonly module = input.required<UsageModule>();
  readonly labels = {
    patients: 'Pacientes',
    offices: 'Consultorios',
    services: 'Servicios',
    employees: 'Colaboradores activos',
  };
  readonly limits = { patients: 5, offices: 1, services: 3, employees: 1 };
}
