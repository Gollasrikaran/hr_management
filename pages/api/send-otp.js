import nodemailer from 'nodemailer';
import { getClient } from '../../lib/postgres';

// Configure SMTP transporter
const transporter = nodemailer.createTransport({
  host: 'smtp.zeptomail.in',
  port: 587,
  secure: false,
  auth: {
    user: 'emailapikey',
    pass: 'PHtE6r0PSuDjjDV8+hMJsfLpQMHwN4Io+uxjeAhA4Y9AX6cEGU1X+tkplDG1+hp5B6QWEPKZmdlp4LPIur/Qc2/sZmZNVGqyqK3sx/VYSPOZsbq6x00UtVsbc0PaVYLvd9Jv1CzQu9qX'
  }
});

// Verify SMTP connection configuration
transporter.verify(function(error, success) {
  if (error) {
    console.error('SMTP Configuration Error:', error);
  } else {
    console.log('SMTP Server is ready to take our messages');
  }
});

const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    // Generate new OTP
    const otp = generateOTP();
    console.log('Generated OTP:', otp);

    // First, try to send the email
    const mailOptions = {
      from: {
        name: 'SuperEngineer.ai Verification Code',
        address: 'noreply@superengineer.ai'
      },
      to: email,
      subject: 'Your Super Engineer Verification Code',
      text: `Hello,\n\nYour verification code is: ${otp}\n\nPlease enter this code to complete your verification. The code is valid for 10 minutes.\n\nThank you,\nSuper Engineer Team`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>Verification Code</h2>
          <p>Hello,</p>
          <p>Your verification code is: <strong style="font-size: 24px; letter-spacing: 2px;">${otp}</strong></p>
          <p>Please enter this code to complete your verification. The code is valid for 10 minutes.</p>
          <p>Thank you,<br>Super Engineer Team</p>
        </div>
      `
    };

    try {
      await transporter.sendMail(mailOptions);
      console.log(`Email sent successfully to ${email}`);
    } catch (emailError) {
      console.error('Email Send Error:', emailError);
      return res.status(500).json({ 
        message: 'Failed to send email',
        error: emailError.message 
      });
    }

    // If email was sent successfully, then handle database operations
    let client;
    try {
      client = await getClient();
      
      // Delete any existing OTP for this email
      await client.query('DELETE FROM otps WHERE email = $1', [email]);

      // Save new OTP
      await client.query(
        'INSERT INTO otps (email, otp, attempts) VALUES ($1, $2, $3)',
        [email, otp, 0]
      );

      res.status(200).json({ message: 'OTP sent successfully' });
    } catch (dbError) {
      console.error('Database Error:', dbError);
      // Still return success since the email was sent
      res.status(200).json({ 
        message: 'OTP sent successfully (database operation failed)',
        warning: 'Database operation failed, but email was sent',
        otp: otp // Include OTP in response for development
      });
    } finally {
      if (client) {
        client.release();
      }
    }
  } catch (error) {
    console.error('Send OTP Error:', {
      message: error.message,
      stack: error.stack,
      code: error.code
    });
    res.status(500).json({ 
      message: 'Failed to send OTP',
      error: error.message 
    });
  }
} 