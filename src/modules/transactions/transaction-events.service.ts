import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

@Injectable()
export class TransactionEvents {
  private readonly changes = new Subject<{ id: string }>();
  readonly created = this.changes.asObservable();

  publish(id: string) {
    this.changes.next({ id });
  }
}
