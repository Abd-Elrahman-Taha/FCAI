import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useGsapEntrance } from '../../hooks/useGsapEntrance';
import { shouldUseMobileLiteMode } from '../../utils/devicePerformance';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { BottomNav } from './BottomNav';
import { MobileDrawer } from './MobileDrawer';
import { ToastContainer } from '../common/ToastContainer';
import { CampusLiveTicker } from '../common/CampusLiveTicker';
import { ScrollToTop } from '../common/ScrollToTop';
import { AICopilotWidget } from '../common/AICopilotWidget';

interface AppShellProps {
  currentPath: string;
  isFullShell?: boolean;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ currentPath, isFullShell = true, children }) => {
  const { isSidebarCollapsed } = useAuth();
  const mainContentRef = useRef<HTMLElement | null>(null);
  useGsapEntrance(mainContentRef, currentPath);
  const liteMode = shouldUseMobileLiteMode();

  if (!isFullShell) {
    return (
      <div className="min-h-screen relative overflow-x-clip bg-transparent">
        <div className="relative z-10">
          {children}
        </div>
        <ToastContainer />
        <ScrollToTop />
      </div>
    );
  }

  return (
    <div className={`app ${isSidebarCollapsed ? 'collapsed' : ''}`} id="app">
      <Sidebar activePath={currentPath} />
      <div className="main relative z-10">
        <Topbar />
        <motion.main
          ref={mainContentRef}
          key={currentPath}
          initial={liteMode ? false : { y: 10 }}
          animate={{ y: 0 }}
          transition={liteMode ? { duration: 0.14 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="content"
          id="content"
        >
          <CampusLiveTicker />
          {children}
        </motion.main>
      </div>
      <BottomNav activePath={currentPath} />
      <MobileDrawer activePath={currentPath} />
      <AICopilotWidget />
      <ToastContainer />
      <ScrollToTop />
    </div>
  );
};
