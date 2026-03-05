/**
 * Mock de envio de notificações.
 * Em produção, substitua por SendGrid (e-mail) e Twilio (SMS).
 */

function sendEmail({ to, subject, body }) {
  console.log(`[notification-service] EMAIL enviado`);
  console.log(`  Para: ${to}`);
  console.log(`  Assunto: ${subject}`);
  console.log(`  Corpo: ${body}`);
}

function sendSMS({ to, message }) {
  console.log(`[notification-service] SMS enviado`);
  console.log(`  Para: ${to}`);
  console.log(`  Mensagem: ${message}`);
}

module.exports = { sendEmail, sendSMS };
