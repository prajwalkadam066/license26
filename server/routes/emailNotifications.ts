import { Router, Request, Response } from 'express';
import { EmailService } from '../emailService';

const router = Router();

// Set admin email (can be configured via environment variable)
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@company.com').trim();
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8000';

// Create email service instance
const emailService = new EmailService(API_BASE_URL, ADMIN_EMAIL);

// POST /api/notifications/check-expiring-licenses
// Check for expiring licenses and send email notifications
router.post('/check-expiring-licenses', async (req: Request, res: Response) => {
  try {
    console.log('📧 Manual email notification check triggered');
    
    const result = await emailService.checkAndSendNotifications();
    
    res.json({
      success: result.success,
      message: result.message,
      emailsSent: result.emailsSent,
      errors: result.errors,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ Email notification check failed:', error);
    
    res.status(500).json({
      success: false,
      error: 'Failed to check and send email notifications',
      message: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
});

// GET /api/notifications/test-email
// Test email functionality (for debugging)
router.get('/test-email', async (req: Request, res: Response) => {
  try {
    const testEmail = (req.query.email as string) || ADMIN_EMAIL;
    
    if (!testEmail) {
      return res.status(400).json({
        success: false,
        error: 'No email address provided',
        hint: 'Add ?email=your@email.com to the URL'
      });
    }

    // Check auth tokens
    const replIdentity = process.env.REPL_IDENTITY;
    const webReplRenewal = process.env.WEB_REPL_RENEWAL;
    const authAvailable = !!(replIdentity || webReplRenewal);

    console.log('🔍 Email Test Diagnostics:');
    console.log('  - Target email:', testEmail);
    console.log('  - REPL_IDENTITY:', replIdentity ? 'Available' : 'Not set');
    console.log('  - WEB_REPL_RENEWAL:', webReplRenewal ? 'Available' : 'Not set');
    console.log('  - Auth token available:', authAvailable);

    if (!authAvailable) {
      return res.status(500).json({
        success: false,
        error: 'No Replit authentication token found',
        message: 'REPL_IDENTITY and WEB_REPL_RENEWAL are both missing. Email sending requires Replit environment authentication.',
        diagnostics: {
          REPL_IDENTITY: !!replIdentity,
          WEB_REPL_RENEWAL: !!webReplRenewal,
          environment: process.env.NODE_ENV || 'development'
        }
      });
    }

    const { sendEmail } = await import('../../src/utils/replitmail');
    
    const result = await sendEmail({
      to: testEmail,
      subject: '🧪 Test Email from License Management System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #4f46e5;">✅ Email Test Successful!</h2>
          <p>This is a test email from your License Management System.</p>
          <p>If you received this, email notifications are working correctly!</p>
          <hr style="border: 1px solid #e5e7eb; margin: 20px 0;" />
          <p style="color: #6b7280; font-size: 14px;">
            Sent at: ${new Date().toISOString()}<br />
            Environment: ${process.env.NODE_ENV || 'development'}
          </p>
        </div>
      `,
      text: `✅ Email Test Successful!\n\nThis is a test email from your License Management System.\nIf you received this, email notifications are working correctly!\n\nSent at: ${new Date().toISOString()}\nEnvironment: ${process.env.NODE_ENV || 'development'}`
    });

    console.log('✅ Test email sent successfully:', {
      accepted: result.accepted,
      rejected: result.rejected,
      messageId: result.messageId
    });

    res.json({
      success: true,
      message: 'Test email sent successfully! Check your inbox.',
      details: {
        accepted: result.accepted,
        rejected: result.rejected || [],
        pending: result.pending || [],
        messageId: result.messageId,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('❌ Test email failed:', error);
    
    res.status(500).json({
      success: false,
      error: 'Failed to send test email',
      message: error instanceof Error ? error.message : 'Unknown error',
      hint: 'Check server logs for more details'
    });
  }
});

export default router;
