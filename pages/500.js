import Link from 'next/link';
import { FiRefreshCw } from 'react-icons/fi';
import { Button } from '../components/Button';

export default function Custom500() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center text-center px-4 fade-in">
      <h1 className="text-9xl font-bold text-primary-600">500</h1>
      <h2 className="text-3xl font-semibold mt-4 mb-2">Server Error</h2>
      <p className="text-gray-500 max-w-md mb-8">
        Sorry, something went wrong. We can&apos;t process your request right now.
      </p>
      <div className="flex space-x-4">
        <Button
          onClick={() => window.location.reload()}
          className="flex items-center"
        >
          <FiRefreshCw className="mr-2" />
          Refresh Page
        </Button>
        <Link href="/">
          <a>
            <Button variant="outline">
              Back to Home
            </Button>
          </a>
        </Link>
      </div>
    </div>
  );
}