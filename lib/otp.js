// Store OTPs temporarily (in production, use a proper database)
const otpStore = new Map();

// Generate a 6-digit OTP
export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send OTP via email
export const sendOTP = async (email) => {
  try {
    const response = await fetch('/api/send-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.message || 'Failed to send OTP');
    }

    return true;
  } catch (error) {
    console.error('Failed to send OTP:', error);
    return false;
  }
};

// Verify OTP
export const verifyOTP = async (email, otp, method = 'email') => {
  try {
    const response = await fetch('/api/verify-otp', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, otp, method }),
    });

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Failed to verify OTP:', error);
    return { valid: false, message: 'Failed to verify OTP' };
  }
}; 