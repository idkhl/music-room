use crate::config::Config;
use crate::error::AuthErrorResponse;
use lettre::{
    AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor,
    message::{Mailbox, header::ContentType},
    transport::smtp::authentication::Credentials,
};

pub enum Mailer {
    Memory,
    Smtp {
        transport: AsyncSmtpTransport<Tokio1Executor>,
        from: Mailbox,
    },
}

impl Mailer {
    pub fn from_config(config: &Config) -> Result<Self, AuthErrorResponse> {
        if config.mail_backend == "memory" {
            return Ok(Self::Memory);
        }

        let from: Mailbox = config
            .smtp_from
            .parse()
            .map_err(|_| AuthErrorResponse::MailDeliveryFailed)?;

        let transport = if config.smtp_tls {
            let creds = Credentials::new(config.smtp_user.clone(), config.smtp_password.clone());
            AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&config.smtp_host)
                .map_err(|e| {
                    tracing::error!(?e, "smtp relay setup failed");
                    AuthErrorResponse::MailDeliveryFailed
                })?
                .port(config.smtp_port)
                .credentials(creds)
                .build()
        } else {
            AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(config.smtp_host.as_str())
                .port(config.smtp_port)
                .build()
        };

        Ok(Self::Smtp { transport, from })
    }

    async fn send(&self, to: &str, subject: &str, body: String) -> Result<(), AuthErrorResponse> {
        match self {
            Self::Memory => {
                tracing::info!(%to, %subject, %body, "memory mailer (no SMTP)");
                Ok(())
            }
            Self::Smtp { transport, from } => {
                let to_mailbox: Mailbox = to
                    .parse()
                    .map_err(|_| AuthErrorResponse::MailDeliveryFailed)?;

                let email = Message::builder()
                    .from(from.clone())
                    .to(to_mailbox)
                    .subject(subject)
                    .header(ContentType::TEXT_PLAIN)
                    .body(body)
                    .map_err(|e| {
                        tracing::error!(?e, "email build failed");
                        AuthErrorResponse::MailDeliveryFailed
                    })?;

                transport.send(email).await.map_err(|e| {
                    tracing::error!(?e, "smtp send failed");
                    AuthErrorResponse::MailDeliveryFailed
                })?;
                Ok(())
            }
        }
    }

    pub async fn send_verification(
        &self,
        to: &str,
        token: &str,
        app_base_url: &str,
    ) -> Result<(), AuthErrorResponse> {
        let link = format!(
            "{}/auth/verify-email?token={}",
            app_base_url.trim_end_matches('/'),
            token
        );
        let body = format!(
            "Welcome to Music Room!\n\nVerify your email with this token:\n{token}\n\nOr open:\n{link}\n\nThis link expires in 1 hour."
        );
        self.send(to, "Verify your Music Room email", body).await
    }

    pub async fn send_password_reset(
        &self,
        to: &str,
        token: &str,
        app_base_url: &str,
    ) -> Result<(), AuthErrorResponse> {
        let link = format!(
            "{}/auth/reset-password?token={}",
            app_base_url.trim_end_matches('/'),
            token
        );
        let body = format!(
            "Password reset requested for Music Room.\n\nUse this token:\n{token}\n\nOr open:\n{link}\n\nThis link expires in 30 minutes.\nIf you did not request this, ignore this email."
        );
        self.send(to, "Reset your Music Room password", body).await
    }
}
