/**
 * Screen 13: My Enrollments View (Phase 3)
 *
 * Delegates directly to live StudentRegistration on the "My Enrollments" tab
 * backed by GET /api/students/me/enrollments and GET /api/students/me/enrollments/{id}.
 */

import React from 'react';
import { StudentRegistration } from './StudentRegistration';

export const StudentRegistrationConfirmation: React.FC = () => {
  return <StudentRegistration initialTab="enrollments" />;
};
