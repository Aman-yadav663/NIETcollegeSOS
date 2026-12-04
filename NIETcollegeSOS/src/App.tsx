/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { AppProvider, useApp } from './context/AppContext';
import { AiAssistantModule } from './components/AiAssistantModule';
import { AuthPortal } from './components/AuthPortal';
import { CampusMapModule } from './components/CampusMapModule';
import { DashboardShell } from './components/DashboardShell';
import { EmergencyReportPortal } from './components/EmergencyReportPortal';
import { FloatingSosWidget } from './components/FloatingSosWidget';
import { Homepage } from './components/Homepage';
import { Navbar } from './components/Navbar';
import { AboutPage, ContactsPage } from './components/PublicPages';
import { QrSafetyModule } from './components/QrSafetyModule';
import { QuickEmergencyCallDrawer } from './components/QuickEmergencyCallDrawer';

function MainRouter() {
  const { route, user } = useApp();

  const isDashboardRoute =
    user &&
    route !== 'home' &&
    route !== 'about' &&
    route !== 'auth';

  if (isDashboardRoute) {
    return (
      <>
        <DashboardShell />
        <FloatingSosWidget />
        <QuickEmergencyCallDrawer />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070D19]">
      <Navbar />
      {route === 'home' && <Homepage />}
      {route === 'auth' && <AuthPortal />}
      {route === 'contacts' && <ContactsPage />}
      {route === 'about' && <AboutPage />}
      {route === 'report-emergency' && (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <EmergencyReportPortal />
        </div>
      )}
      {route === 'map' && (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <CampusMapModule />
        </div>
      )}
      {route === 'qr' && (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <QrSafetyModule />
        </div>
      )}
      {route === 'ai' && (
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <AiAssistantModule />
        </div>
      )}
      {!user &&
        !['home', 'auth', 'contacts', 'about', 'report-emergency', 'map', 'qr', 'ai'].includes(
          route
        ) && <AuthPortal />}
      <FloatingSosWidget />
      <QuickEmergencyCallDrawer />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
