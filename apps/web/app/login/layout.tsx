import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Login | Agrinova',
  description: 'Masuk ke sistem digital panen & gate check kebun sawit Agrinova',
  robots: {
    index: false,
    follow: false,
  },
};

interface LoginLayoutProps {
  children: React.ReactNode;
}

export default function LoginLayout({ children }: LoginLayoutProps) {
  return (
    <div className="min-h-screen">
      {children}
    </div>
  );
}