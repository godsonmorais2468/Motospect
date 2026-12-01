import { Navigate, createBrowserRouter } from 'react-router-dom'
import type { ComponentType } from 'react'
import { AdminLayout } from '@/layouts/AdminLayout'
import { InspectorLayout } from '@/layouts/InspectorLayout'
import { BootFallback, NotFound, RootShell, RouteError } from '@/layouts/RouteStates'
import { RequireRole, RootRedirect } from './guards'
import { enableScreenTransitions } from './transitions'

const page = (loader: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await loader()).default,
})

export const router = createBrowserRouter([
  {
    element: <RootShell />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <BootFallback />,
    children: [
      {
        path: '/',
        element: <RootRedirect />,
        errorElement: <RouteError />,
        hydrateFallbackElement: <BootFallback />,
      },
      {
        path: '/login',
        lazy: page(() => import('@/features/auth/LoginPage')),
        errorElement: <RouteError />,
        hydrateFallbackElement: <BootFallback />,
      },
      {
        path: '/admin',
        element: (
          <RequireRole role="admin">
            <AdminLayout />
          </RequireRole>
        ),
        errorElement: <RouteError />,
        hydrateFallbackElement: <BootFallback />,
        children: [
          { index: true, element: <Navigate to="dashboard" replace /> },
          {
            path: 'dashboard',
            lazy: page(() => import('@/features/dashboard/DashboardPage')),
          },
          {
            path: 'reports',
            lazy: page(() => import('@/features/reports/ReportsPage')),
          },
          {
            path: 'clients',
            lazy: page(() => import('@/features/clients/ClientsPage')),
          },
          {
            path: 'settings',
            lazy: page(() => import('@/features/settings/SettingsPage')),
          },
          {
            path: 'support',
            lazy: page(() => import('@/features/support/SupportPage')),
          },
          { path: 'templates', element: <Navigate to="/admin/categories" replace /> },
          {
            path: 'inspections',
            lazy: page(() => import('@/features/inspections/InspectionsPage')),
          },
          {
            path: 'inspections/new',
            lazy: page(() => import('@/features/bookings/NewBookingPage')),
          },
          {
            path: 'inspections/:id/review',
            lazy: page(() => import('@/features/review/ReviewPage')),
          },
          {
            path: 'reports/:id',
            lazy: page(() => import('@/features/reports/AdminReportPage')),
          },
          {
            path: 'categories',
            lazy: page(() => import('@/features/categories/CategoriesPage')),
          },
          {
            path: 'categories/:id',
            lazy: page(() => import('@/features/categories/CategoryEditorPage')),
          },
          {
            path: 'inspectors',
            lazy: page(() => import('@/features/inspectors/InspectorsPage')),
          },
          { path: '*', element: <Navigate to="/admin/dashboard" replace /> },
        ],
      },
      {
        path: '/inspector',
        element: (
          <RequireRole role="inspector">
            <InspectorLayout />
          </RequireRole>
        ),
        errorElement: <RouteError />,
        hydrateFallbackElement: <BootFallback />,
        children: [
          { index: true, element: <Navigate to="jobs" replace /> },
          {
            path: 'jobs',
            lazy: page(() => import('@/features/dashboard/DashboardPage')),
          },
          { path: 'dashboard', element: <Navigate to="/inspector/jobs" replace /> },
          {
            path: 'inspections',
            lazy: page(() => import('@/features/inspector/InspectorInspectionsPage')),
          },
          {
            path: 'reports',
            lazy: page(() => import('@/features/reports/ReportsPage')),
          },
          {
            path: 'clients',
            lazy: page(() => import('@/features/clients/ClientsPage')),
          },
          {
            path: 'templates',
            lazy: page(() => import('@/features/inspector/TemplatesPage')),
          },
          {
            path: 'settings',
            lazy: page(() => import('@/features/settings/SettingsPage')),
          },
          {
            path: 'support',
            lazy: page(() => import('@/features/support/SupportPage')),
          },
          {
            path: 'new',
            lazy: page(() => import('@/features/inspector/NewInspectionPage')),
          },
          {
            path: 'jobs/:id',
            lazy: page(() => import('@/features/inspector/JobDetailPage')),
          },
          {
            path: 'jobs/:id/report',
            lazy: page(() => import('@/features/inspector/InspectorReportPage')),
            handle: { chrome: false },
          },
          {
            path: 'jobs/:id/inspection',
            lazy: page(() => import('@/features/inspector/wizard/InspectionWizardPage')),
            handle: { chrome: false },
          },
          {
            path: 'jobs/:id/review',
            lazy: page(() => import('@/features/inspector/PreviewPage')),
            handle: { chrome: false },
          },
        ],
      },
      {
        path: '/reports/:id',
        lazy: page(() => import('@/features/reports/PublicReportPage')),
        errorElement: <RouteError />,
        hydrateFallbackElement: <BootFallback />,
      },
      { path: '*', element: <NotFound /> },
    ],
  },
])

enableScreenTransitions(router)
