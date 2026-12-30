import React from 'react';
import type { UserRole } from '../types';
import { LandingLumina } from './landing/LandingLumina';

export interface LandingPageProps {
  onOpenLogin: (preferredRole?: UserRole) => void;
}

/**
 * Official Locked-In Landing Page for CTECH KTX SmartHub
 * (Neo-Brutalist CTECH Emerald Edition — adapted from SuperDesign Lumina SaaS).
 */
export const LandingPage: React.FC<LandingPageProps> = ({ onOpenLogin }) => {
  return <LandingLumina onOpenLogin={onOpenLogin} />;
};

export default LandingPage;
