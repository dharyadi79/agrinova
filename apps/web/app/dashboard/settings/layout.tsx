import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Settings - AgrInova Dashboard',
  description: 'Configure your dashboard preferences and settings',
};

interface SettingsLayoutProps {
  children: React.ReactNode;
}

export default function SettingsLayout({ children }: SettingsLayoutProps) {
  return (
    <div className="container mx-auto py-6">
      <div className="max-w-6xl mx-auto">
        {children}
      </div>
    </div>
  );
}