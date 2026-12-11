import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import type { Role } from '@/types'
import { ADMIN_ONLY_ROLES, ORDER_WRITE_ROLES, useAdminStore } from '@/stores/adminStore'

declare module 'vue-router' {
  interface RouteMeta {
    requiredRoles?: readonly Role[]
    unauthorizedRedirect?: { name: string }
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
    },
    {
      path: '/clients',
      name: 'clients',
      component: () => import('../views/ClientsView.vue'),
    },
    {
      path: '/clients/:id',
      name: 'client-details',
      component: () => import('../views/ClientDetailsView.vue'),
    },
    {
      path: '/orders',
      name: 'orders',
      component: () => import('../views/OrdersView.vue'),
    },
    {
      path: '/orders/new',
      name: 'order-new',
      component: () => import('../views/NewOrderView.vue'),
      meta: {
        requiredRoles: ORDER_WRITE_ROLES,
        unauthorizedRedirect: { name: 'orders' },
      },
    },
    {
      path: '/orders/:id',
      name: 'order-edit',
      component: () => import('../views/EditOrderView.vue'),
    },
    {
      path: '/products',
      name: 'products',
      component: () => import('../views/ProductsView.vue'),
    },
    {
      path: '/report',
      name: 'report',
      component: () => import('../views/ReportView.vue'),
    },
    {
      path: '/change-password',
      name: 'change-password',
      component: () => import('../views/ChangePasswordView.vue'),
    },
    {
      path: '/admin/users',
      name: 'admin-users',
      component: () => import('../views/AdminUsersView.vue'),
      meta: {
        requiredRoles: ADMIN_ONLY_ROLES,
        unauthorizedRedirect: { name: 'home' },
      },
    },
  ],
})

const PUBLIC_ROUTES = new Set(['login', 'change-password'])

router.beforeEach((to) => {
  const adminStore = useAdminStore()
  const isAuthenticated = adminStore.ensureAuthFresh()
  const routeName = typeof to.name === 'string' ? to.name : ''

  if (!isAuthenticated && !PUBLIC_ROUTES.has(routeName)) {
    return { name: 'login' }
  }

  const requiredRoles = to.meta.requiredRoles
  if (requiredRoles && requiredRoles.length > 0 && !adminStore.hasAnyRole(requiredRoles)) {
    return to.meta.unauthorizedRedirect ?? { name: 'home' }
  }
})

export default router
