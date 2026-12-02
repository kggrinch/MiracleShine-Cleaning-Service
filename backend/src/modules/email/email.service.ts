import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isEmail } from 'class-validator';
import nodemailer, { type Transporter } from 'nodemailer';

type EmailSection = {
  heading: string;
  rows: Array<{ label: string; value: string }>;
};

export type QuoteRequestNotification = {
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  serviceName: string;
  propertyType: string;
  squareFootage: number | null;
  bedrooms: number | null;
  bathrooms: string | null;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  preferredDate: Date | null;
  preferredTime: Date | null;
  notes: string | null;
  submittedAt: Date;
};

export type ContactMessageNotification = {
  customerName: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  submittedAt: Date;
};

type SmtpSettings = {
  host: string;
  port: number;
  secure: boolean;
  from: string;
  to: string;
  user?: string;
  password?: string;
};

const NOT_PROVIDED = 'Not provided';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter?: Transporter;
  private missingConfigurationWarningLogged = false;

  constructor(private readonly config: ConfigService) {}

  async notifyQuoteRequest(request: QuoteRequestNotification): Promise<void> {
    const customerName = request.customerName.trim();
    const sections: EmailSection[] = [
      {
        heading: 'Customer information',
        rows: [
          { label: 'Name', value: customerName },
          { label: 'Email', value: request.customerEmail },
          { label: 'Phone', value: request.customerPhone || NOT_PROVIDED },
        ],
      },
      {
        heading: 'Requested service',
        rows: [
          { label: 'Service', value: request.serviceName },
          { label: 'Property type', value: request.propertyType },
        ],
      },
      {
        heading: 'Property details',
        rows: [
          {
            label: 'Square footage',
            value: this.formatOptional(request.squareFootage),
          },
          { label: 'Bedrooms', value: this.formatOptional(request.bedrooms) },
          {
            label: 'Bathrooms',
            value: request.bathrooms || NOT_PROVIDED,
          },
          {
            label: 'Address',
            value: `${request.streetAddress}, ${request.city}, ${request.state} ${request.postalCode}`,
          },
        ],
      },
      {
        heading: 'Schedule and notes',
        rows: [
          {
            label: 'Preferred date',
            value: this.formatDate(request.preferredDate),
          },
          {
            label: 'Preferred time',
            value: this.formatTime(request.preferredTime),
          },
          {
            label: 'Additional notes',
            value: request.notes?.trim() || NOT_PROVIDED,
          },
          {
            label: 'Submitted',
            value: this.formatDateTime(request.submittedAt),
          },
        ],
      },
    ];

    await this.sendAdminNotification({
      category: 'quote request',
      replyTo: request.customerEmail,
      subject: `New Quote Request - ${this.oneLine(customerName)}`,
      title: 'New quote request',
      sections,
    });
  }

  async notifyContactMessage(
    message: ContactMessageNotification,
  ): Promise<void> {
    const sections: EmailSection[] = [
      {
        heading: 'Customer information',
        rows: [
          { label: 'Name', value: message.customerName },
          { label: 'Email', value: message.email },
          { label: 'Phone', value: message.phone || NOT_PROVIDED },
        ],
      },
      {
        heading: 'Message',
        rows: [
          { label: 'Subject', value: message.subject },
          { label: 'Details', value: message.message },
          {
            label: 'Submitted',
            value: this.formatDateTime(message.submittedAt),
          },
        ],
      },
    ];

    await this.sendAdminNotification({
      category: 'contact message',
      replyTo: message.email,
      subject: `New Contact Message - ${this.oneLine(message.customerName)}`,
      title: 'New contact message',
      sections,
    });
  }

  private async sendAdminNotification(notification: {
    category: string;
    replyTo: string;
    subject: string;
    title: string;
    sections: EmailSection[];
  }): Promise<void> {
    try {
      const settings = this.getSmtpSettings();
      if (!settings) {
        if (!this.missingConfigurationWarningLogged) {
          this.logger.warn(
            'Email notification skipped: configure SMTP_HOST, SMTP_PORT, SMTP_FROM, and ADMIN_NOTIFICATION_EMAIL.',
          );
          this.missingConfigurationWarningLogged = true;
        }
        return;
      }

      const transport = this.getTransporter(settings);
      const { text, html } = this.renderMessage(
        notification.title,
        notification.sections,
      );
      await transport.sendMail({
        from: settings.from,
        to: settings.to,
        replyTo: notification.replyTo,
        subject: notification.subject,
        text,
        html,
      });
      this.logger.log(
        `Sent administrator ${notification.category} notification.`,
      );
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'Unknown error';
      this.logger.error(
        `Administrator ${notification.category} email delivery failed (${reason}).`,
      );
    }
  }

  private getSmtpSettings(): SmtpSettings | undefined {
    const host = this.config.get<string>('SMTP_HOST')?.trim();
    const portValue = this.config.get<string>('SMTP_PORT')?.trim();
    const from = this.config.get<string>('SMTP_FROM')?.trim();
    const to = this.config.get<string>('ADMIN_NOTIFICATION_EMAIL')?.trim();
    const secureValue =
      this.config.get<string>('SMTP_SECURE')?.trim() ?? 'false';
    const user = this.config.get<string>('SMTP_USER')?.trim();
    const password = this.config.get<string>('SMTP_PASSWORD')?.trim();
    const port = portValue ? Number(portValue) : Number.NaN;

    if (
      !host ||
      !from ||
      !to ||
      !isEmail(to) ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      (secureValue !== 'true' && secureValue !== 'false') ||
      Boolean(user) !== Boolean(password)
    ) {
      return undefined;
    }

    return {
      host,
      port,
      secure: secureValue === 'true',
      from,
      to,
      ...(user && password ? { user, password } : {}),
    };
  }

  private getTransporter(settings: SmtpSettings): Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: settings.host,
        port: settings.port,
        secure: settings.secure,
        ...(settings.user && settings.password
          ? { auth: { user: settings.user, pass: settings.password } }
          : {}),
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
    }
    return this.transporter;
  }

  private renderMessage(
    title: string,
    sections: EmailSection[],
  ): { text: string; html: string } {
    const text = [
      `MiracleShine Cleaning Service - ${title}`,
      '',
      ...sections.flatMap((section) => [
        section.heading,
        ...section.rows.map(({ label, value }) => `${label}: ${value}`),
        '',
      ]),
    ].join('\n');

    const htmlSections = sections
      .map(
        (section) => `
          <h2 style="margin:28px 0 10px;color:#0f3d4a;font-size:17px">
            ${this.escapeHtml(section.heading)}
          </h2>
          <table role="presentation" style="width:100%;border-collapse:collapse">
            ${section.rows
              .map(
                ({ label, value }) => `
                  <tr>
                    <td style="width:160px;padding:8px 10px 8px 0;color:#52636a;vertical-align:top">
                      <strong>${this.escapeHtml(label)}</strong>
                    </td>
                    <td style="padding:8px 0;color:#1f2933;vertical-align:top">
                      ${this.escapeHtml(value).replace(/\r?\n/g, '<br>')}
                    </td>
                  </tr>`,
              )
              .join('')}
          </table>`,
      )
      .join('');
    const html = `
      <div style="background:#f3f7f7;padding:32px 16px;font-family:Arial,sans-serif;color:#1f2933">
        <div style="max-width:680px;margin:0 auto;background:#fff;border:1px solid #dce7e8;border-radius:16px;overflow:hidden">
          <div style="background:#0f3d4a;padding:24px 28px;color:#fff">
            <p style="margin:0 0 6px;font-size:12px;letter-spacing:2px;text-transform:uppercase">
              MiracleShine Cleaning Service
            </p>
            <h1 style="margin:0;font-size:24px">${this.escapeHtml(title)}</h1>
          </div>
          <div style="padding:8px 28px 28px">
            ${htmlSections}
          </div>
        </div>
      </div>`;

    return { text, html };
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return entities[character];
    });
  }

  private formatOptional(value: number | null): string {
    return value === null ? NOT_PROVIDED : String(value);
  }

  private formatDate(value: Date | null): string {
    return value ? value.toISOString().slice(0, 10) : NOT_PROVIDED;
  }

  private formatTime(value: Date | null): string {
    return value ? value.toISOString().slice(11, 16) : NOT_PROVIDED;
  }

  private formatDateTime(value: Date): string {
    return `${value.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }

  private oneLine(value: string): string {
    return value.replace(/\s+/g, ' ').trim();
  }
}
