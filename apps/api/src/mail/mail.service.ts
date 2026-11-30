import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Job } from 'pg-boss';
import { QueueService } from '../queue/queue.service.js';
import { MAIL_TRANSPORT, type MailTransport } from './mail.transport.js';
import type { MailJob, MailTemplateId } from './mail.types.js';
import { renderMail } from './templates/index.js';

export const MAIL_QUEUE = 'mail.send';

/**
 * Queues e-mails and delivers them from the worker (ADR-0013, ADR-0004).
 * Jobs can contain one-time links, so completed jobs are deleted after one hour and
 * unprocessed ones after one day. Recipients are never logged.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly queue: QueueService,
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport,
  ) {
    queue.define({
      name: MAIL_QUEUE,
      options: {
        retryLimit: 5,
        retryDelay: 30,
        retryBackoff: true,
        deleteAfterSeconds: 3600,
        retentionSeconds: 86_400,
      },
    });
    queue.handle<MailJob>(MAIL_QUEUE, (job) => this.deliver(job));
  }

  async enqueue<T extends MailTemplateId>(job: MailJob<T>): Promise<void> {
    await this.queue.send(MAIL_QUEUE, job);
  }

  async deliver(job: Pick<Job<MailJob>, 'id' | 'data'>): Promise<void> {
    const rendered = renderMail(job.data);
    await this.transport.send({ to: job.data.to, ...rendered });
    this.logger.log(`Delivered ${job.data.template} e-mail (job ${job.id})`);
  }
}
