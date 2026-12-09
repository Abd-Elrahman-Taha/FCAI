/**
 * Screen 98 route alias -> delegates directly to the live Phase 4 Official Exam Management page.
 * All static Screen 98 mock schedule data has been removed.
 */

import React from 'react';
import { AdminExamManagement } from './AdminExamManagement';

export const AdminExamScheduleManagement: React.FC = () => <AdminExamManagement />;
