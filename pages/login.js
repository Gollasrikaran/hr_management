import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Image from 'next/image';
import { FiLock, FiMail, FiAlertCircle, FiPhone, FiKey } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { login, isAuthenticated } from '../lib/auth';
import { sendOTP, verifyOTP } from '../lib/otp';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Label } from '../components/Label';

export default function Login() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    otp: ''
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showOTPInput, setShowOTPInput] = useState(false);
  const [showOTPMethodSelection, setShowOTPMethodSelection] = useState(false);
  const [selectedOTPMethod, setSelectedOTPMethod] = useState(null); // 'email' or 'manual'
  const router = useRouter();

  // If already logged in, redirect to dashboard
  useEffect(() => {
    if (isAuthenticated()) {
      console.log('User is authenticated, redirecting to dashboard');
      router.push('/');
    }
  }, [router]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    // Clear error when user starts typing
    if (error) setError('');
  };

  const handleOTPMethodSelection = async (method) => {
    setSelectedOTPMethod(method);
    setIsLoading(true);
    setError('');

    try {
      if (method === 'email') {
        // Send OTP via email
        console.log('Sending OTP to:', formData.email);
        const otpSent = await sendOTP(formData.email);
        if (otpSent) {
          setShowOTPMethodSelection(false);
          setShowOTPInput(true);
          toast.info('OTP sent to your email');
        } else {
          throw new Error('Failed to send OTP');
        }
      } else if (method === 'manual') {
        // Show manual OTP input
        setShowOTPMethodSelection(false);
        setShowOTPInput(true);
        toast.info('Enter the manual verification code: 000000');
      }
    } catch (err) {
      console.error('OTP method selection error:', err);
      setError(err.message);
      toast.error(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      // Simple validation
      if (!formData.email) {
        throw new Error('Please enter your email');
      }

      // Check if it's admin login
      if (formData.email === 'admin@tericsoft.com') {
        if (!formData.password) {
          throw new Error('Please enter your password');
        }
        const success = login(formData.email, formData.password);
        if (success) {
          toast.success('Login successful!');
          router.push('/');
        } else {
          throw new Error('Invalid email or password');
        }
      } else {
        // For non-admin users, first check if the email exists
        const employeeResponse = await fetch('/api/auth/employee', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: formData.email }),
        });

        if (!employeeResponse.ok) {
          throw new Error('User does not exist');
        }

        // Email exists, proceed with OTP flow
        if (!showOTPInput && !showOTPMethodSelection) {
          // First step: Show OTP method selection
          setShowOTPMethodSelection(true);
          setIsLoading(false);
          return;
        } else if (showOTPInput) {
          // Final step: Verify OTP
          if (!formData.otp) {
            throw new Error('Please enter the OTP');
          }
          console.log('Verifying OTP for:', formData.email);
          const response = await verifyOTP(formData.email, formData.otp, selectedOTPMethod);
          console.log('OTP verification response:', response);
          
          if (response.valid || response.message === 'OTP verified successfully') {
            console.log('OTP verified, fetching employee data');
            
            // Fetch employee data
            try {
              const employeeResponse = await fetch('/api/auth/employee', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email: formData.email }),
              });
              
              if (employeeResponse.ok) {
                const { employee } = await employeeResponse.json();
                console.log('Employee data fetched:', employee);
                
                const success = login(formData.email, 'otp-verified', employee);
                console.log('Login result:', success);
                
                if (success) {
                  console.log('Login successful, redirecting to dashboard');
                  toast.success(`Welcome back, ${employee.name}!`);
                  // Force a page reload to ensure auth state is updated
                  window.location.href = '/';
                } else {
                  throw new Error('Login failed');
                }
              } else {
                const errorData = await employeeResponse.json();
                throw new Error(errorData.message || 'Employee not found');
              }
            } catch (employeeError) {
              console.error('Error fetching employee data:', employeeError);
              throw new Error('Employee account not found. Please contact your administrator.');
            }
          } else {
            throw new Error(response.message || 'Invalid OTP');
          }
        }
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.message);
      toast.error(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const resetFlow = () => {
    setShowOTPInput(false);
    setShowOTPMethodSelection(false);
    setSelectedOTPMethod(null);
    setFormData(prev => ({ ...prev, otp: '' }));
    setError('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
      <div className="w-full max-w-4xl grid md:grid-cols-2 shadow-xl rounded-xl overflow-hidden">
        {/* Left: Image Side */}
        <div className="hidden md:block relative bg-primary-600">
          <div className="absolute inset-0">
            <Image
              src="https://images.unsplash.com/photo-1497215728101-856f4ea42174?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=1170&q=80"
              alt="Office desk with computer"
              layout="fill"
              objectFit="cover"
              className="mix-blend-overlay opacity-20"
            />
          </div>
          <div className="relative z-10 flex flex-col justify-center items-center text-center p-12 text-white h-full">
            <div className="max-w-md">
              <h2 className="text-4xl font-bold mb-2 leading-tight">
                Tericsoft
              </h2>
              <h2 className="text-4xl font-bold mb-2 leading-tight">
                Scorecard Portal
              </h2>
            </div>
          </div>
        </div>
        
        {/* Right: Login Form */}
        <div className="bg-white p-8 md:p-12 flex flex-col justify-center">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold mb-2">Welcome Back</h2>
            <p className="text-gray-500">Sign in to your account</p>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="bg-red-50 text-red-600 p-3 rounded-md flex items-center text-sm mb-4">
                <FiAlertCircle className="mr-2 flex-shrink-0" />
                {error}
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <FiMail />
                </div>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  className="pl-10"
                  required
                  autoComplete="email"
                  disabled={showOTPInput || showOTPMethodSelection}
                />
              </div>
            </div>
            
            {!showOTPInput && !showOTPMethodSelection && formData.email === 'admin@tericsoft.com' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <FiLock />
                  </div>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleChange}
                    className="pl-10"
                    autoComplete="current-password"
                  />
                </div>
              </div>
            )}

            {/* OTP Method Selection */}
            {showOTPMethodSelection && (
              <div className="space-y-4">
                <div className="text-center">
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Choose Verification Method</h3>
                  <p className="text-sm text-gray-500">How would you like to receive your verification code?</p>
                </div>
                
                <div className="grid grid-cols-1 gap-3">
                  <button
                    type="button"
                    onClick={() => handleOTPMethodSelection('email')}
                    disabled={isLoading}
                    className="flex items-center justify-center px-4 py-3 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FiMail className="mr-3 h-5 w-5 text-gray-400" />
                    Send OTP to Email
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => handleOTPMethodSelection('manual')}
                    disabled={isLoading}
                    className="flex items-center justify-center px-4 py-3 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FiKey className="mr-3 h-5 w-5 text-gray-400" />
                    Manual Entry (Test Mode)
                  </button>
                </div>
                
                <button
                  type="button"
                  onClick={resetFlow}
                  className="w-full text-sm text-gray-500 hover:text-gray-700"
                >
                  ← Back to email entry
                </button>
              </div>
            )}

            {showOTPInput && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="otp">
                    {selectedOTPMethod === 'email' ? 'Email Verification Code' : 'Manual Verification Code'}
                  </Label>
                  {selectedOTPMethod === 'manual' && (
                    <p className="text-xs text-gray-500">Enter: 000000</p>
                  )}
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <FiLock />
                    </div>
                    <Input
                      id="otp"
                      name="otp"
                      type="text"
                      placeholder="Enter 6-digit code"
                      value={formData.otp}
                      onChange={handleChange}
                      className="pl-10"
                      maxLength={6}
                      pattern="[0-9]*"
                      inputMode="numeric"
                    />
                  </div>
                </div>
                
                <button
                  type="button"
                  onClick={resetFlow}
                  className="w-full text-sm text-gray-500 hover:text-gray-700"
                >
                  ← Back to verification method
                </button>
              </div>
            )}

            {!showOTPMethodSelection && (
              <Button 
                type="submit" 
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? 'Processing...' : showOTPInput ? 'Verify Code' : 'Continue'}
              </Button>
            )}
          </form>
          
          {!showOTPInput && (
            <div className="mt-8 text-center text-sm text-gray-500">
              <div className="mb-1">Admin Login: admin@tericsoft.com</div>
              <div className="font-medium text-gray-600">Password: admin123</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
