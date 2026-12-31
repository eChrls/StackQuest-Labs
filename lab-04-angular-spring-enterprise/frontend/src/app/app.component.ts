import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { catchError, map, of } from 'rxjs';

const CLOSE_URL = '/api/support-requests/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/close';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <input formControlName="subject" aria-label="Subject">
      <select formControlName="priority" aria-label="Priority">
        <option>LOW</option>
        <option>HIGH</option>
      </select>
      <button>Close</button>
    </form>
    <p>{{ message() }}</p>
  `,
})
export class AppComponent {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);

  form = this.fb.nonNullable.group({ subject: ['', [Validators.required]], priority: ['LOW'] });
  message = signal('');

  submit() {
    this.http
      .post(CLOSE_URL, this.form.value)
      .pipe(
        catchError(() => of('Could not close')),
        map(() => 'Closed'),
      )
      .subscribe((text) => this.message.set(text));
  }
}

export const httpProvider = provideHttpClient();
