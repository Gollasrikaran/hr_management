import Link from 'next/link';
import { FiShield, FiHome, FiArrowLeft } from 'react-icons/fi';
import { Button } from '../components/Button';
import { Card } from '../components/Card';

export default function Unauthorized() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-red-100 p-4 rounded-full">
            <FiShield className="h-12 w-12 text-red-600" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
          Access Restricted
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          You don&apos;t have permission to access this page
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <Card>
          <Card.Content className="py-8 px-6">
            <div className="text-center">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Insufficient Permissions
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                This page is restricted to users with specific roles. If you believe you should have access, please contact your administrator.
              </p>
              <div className="space-y-3">
                <Link href="/">
                  <a className="w-full">
                    <Button className="w-full">
                      <FiHome className="mr-2" />
                      Go to Dashboard
                    </Button>
                  </a>
                </Link>
                <button 
                  onClick={() => window.history.back()}
                  className="w-full"
                >
                  <Button variant="outline" className="w-full">
                    <FiArrowLeft className="mr-2" />
                    Go Back
                  </Button>
                </button>
              </div>
            </div>
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
