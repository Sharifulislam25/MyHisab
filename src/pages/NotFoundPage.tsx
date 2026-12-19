import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';

export default function NotFoundPage() {
  return (
    <>
      <PageHeader title="Not found" back />
      <p className="mt-10 text-center text-muted">This page doesn’t exist. <Link to="/" className="text-primary">Go home</Link></p>
    </>
  );
}
