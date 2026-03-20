import Link from 'next/link';
import { FiHome } from 'react-icons/fi';
import { Button } from '../components/Button';

export default function Custom404() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center text-center px-4 fade-in">
      <h1 className="text-9xl font-bold text-primary-600">404</h1>
      <h2 className="text-3xl font-semibold mt-4 mb-2">Page Not Found</h2>
      <p className="text-gray-500 max-w-md mb-8">
        The page you are looking for might have been removed, had its name changed, 
        or is temporarily unavailable.
      </p>
      <Link href="/">
        <a>
          <Button className="flex items-center">
            <FiHome className="mr-2" />
            Back to Home
          </Button>
        </a>
      </Link>
    </div>
  );
}