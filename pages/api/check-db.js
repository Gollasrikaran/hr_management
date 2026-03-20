import { supabase } from '../../lib/supabase';

export default async function handler(req, res) {
  try {
    // Check if the otps table exists
    const { data: tableInfo, error: tableError } = await supabase
      .from('otps')
      .select('*')
      .limit(1);

    if (tableError) {
      console.error('Database Check Error:', tableError);
      return res.status(500).json({
        status: 'error',
        message: 'Database check failed',
        error: tableError.message
      });
    }

    // Try to insert a test record
    const { error: insertError } = await supabase
      .from('otps')
      .insert([
        {
          email: 'test@example.com',
          otp: '123456',
          attempts: 0,
          created_at: new Date().toISOString()
        }
      ]);

    if (insertError) {
      console.error('Insert Test Error:', insertError);
      return res.status(500).json({
        status: 'error',
        message: 'Insert test failed',
        error: insertError.message
      });
    }

    // Clean up test record
    await supabase
      .from('otps')
      .delete()
      .eq('email', 'test@example.com');

    res.status(200).json({
      status: 'success',
      message: 'Database is working correctly',
      tableExists: true,
      canInsert: true,
      canDelete: true
    });
  } catch (error) {
    console.error('Check DB Error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to check database',
      error: error.message
    });
  }
} 