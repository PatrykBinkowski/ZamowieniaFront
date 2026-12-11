import { computed, ref, type Ref } from 'vue'
import { defineStore } from 'pinia'
import { Role, type User } from '@/types'

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.')
    if (parts.length < 2) return null
    const base64Url = parts[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    )
    return JSON.parse(json) as Record<string, unknown>
  } catch {
    return null
  }
}

function extractRoleFromPayload(payload: Record<string, unknown> | null): Role | null {
  if (!payload) return null
  const candidates: string[] = []
  const pushVal = (v: unknown) => {
    if (typeof v === 'string') {
      candidates.push(v)
    } else if (Array.isArray(v)) {
      v.forEach(pushVal)
    } else if (v && typeof v === 'object' && 'authority' in v) {
      pushVal((v as { authority?: unknown }).authority)
    }
  }
  pushVal(payload.role)
  pushVal(payload.roles)
  pushVal(payload.authorities)

  for (const raw of candidates) {
    const upper = raw.toUpperCase()
    if (upper === 'ROLE_ADMIN' || upper === 'ADMIN') return Role.ROLE_ADMIN
    if (upper === 'ROLE_TRADER' || upper === 'TRADER') return Role.ROLE_TRADER
    if (upper === 'ROLE_ACCOUNTANT' || upper === 'ACCOUNTANT') return Role.ROLE_ACCOUNTANT
    if (upper === 'ROLE_WAREHOUSEMAN' || upper === 'WAREHOUSEMAN') return Role.ROLE_WAREHOUSEMAN
  }
  return null
}

export const ADMIN_ONLY_ROLES: readonly Role[] = [Role.ROLE_ADMIN]
export const ORDER_WRITE_ROLES: readonly Role[] = [Role.ROLE_ADMIN, Role.ROLE_TRADER]
export const ORDER_CONFIRM_CANCEL_ROLES: readonly Role[] = [
  Role.ROLE_ADMIN,
  Role.ROLE_ACCOUNTANT,
  Role.ROLE_TRADER,
]
export const ORDER_SEND_ROLES: readonly Role[] = [Role.ROLE_ADMIN, Role.ROLE_WAREHOUSEMAN]

export function roleMatchesAny(
  userRole: Role | null | undefined,
  allowedRoles: readonly Role[],
): boolean {
  if (!userRole || allowedRoles.length === 0) return false
  // Mirrors Spring Security RoleHierarchy: ADMIN implies ACCOUNTANT, TRADER, WAREHOUSEMAN
  if (userRole === Role.ROLE_ADMIN) return true
  return allowedRoles.includes(userRole)
}

export const useAdminStore = defineStore('admin', () => {
  const currentUser: Ref<User | null> = ref(null)
  const token: Ref<string | null> = ref(localStorage.getItem('token'))
  const userRole: Ref<Role | null> = ref(null)
  const tokenExp: Ref<number | null> = ref(null)

  const isLoggedIn = computed(() => Boolean(token.value))
  const hasRoleClaim = computed(() => userRole.value !== null)
  const isAdmin = computed(() => userRole.value === Role.ROLE_ADMIN)

  function hasRole(role: Role): boolean {
    return isLoggedIn.value && roleMatchesAny(userRole.value, [role])
  }

  function hasAnyRole(roles: readonly Role[]): boolean {
    return isLoggedIn.value && roleMatchesAny(userRole.value, roles)
  }

  const canManageUsers = computed(() => hasAnyRole(ADMIN_ONLY_ROLES))
  const canCreateOrder = computed(() => hasAnyRole(ORDER_WRITE_ROLES))
  const canEditOrder = computed(() => hasAnyRole(ORDER_WRITE_ROLES))
  const canDeleteOrder = computed(() => hasAnyRole(ORDER_WRITE_ROLES))
  const canConfirmOrder = computed(() => hasAnyRole(ORDER_CONFIRM_CANCEL_ROLES))
  const canCancelOrder = computed(() => hasAnyRole(ORDER_CONFIRM_CANCEL_ROLES))
  const canSendOrder = computed(() => hasAnyRole(ORDER_SEND_ROLES))

  function syncFromStorage(temporaryPassword = false) {
    const storedToken = localStorage.getItem('token')
    token.value = storedToken
    if (!storedToken) {
      currentUser.value = null
      userRole.value = null
      tokenExp.value = null
      return null
    }

    const payload = decodeJwtPayload(storedToken)
    const exp = typeof payload?.exp === 'number' ? payload.exp : null
    if (exp && exp * 1000 < Date.now()) {
      logout()
      return null
    }

    tokenExp.value = exp
    const role = extractRoleFromPayload(payload)
    userRole.value = role

    const username =
      (typeof payload?.sub === 'string' && payload.sub) ||
      (typeof payload?.username === 'string' && payload.username) ||
      localStorage.getItem('username') ||
      ''

    currentUser.value = role
      ? {
          username,
          temporaryPassword,
          role,
        }
      : {
          username,
          temporaryPassword,
          role: Role.ROLE_TRADER,
        }
    return currentUser.value
  }

  function ensureAuthFresh(): boolean {
    const storedToken = localStorage.getItem('token')
    if (storedToken !== token.value) {
      syncFromStorage()
    } else if (tokenExp.value && tokenExp.value * 1000 < Date.now()) {
      logout()
    }
    return isLoggedIn.value
  }

  function setAuth(newToken: string, username?: string, temporaryPassword = false) {
    localStorage.setItem('token', newToken)
    if (username) {
      localStorage.setItem('username', username)
    }
    syncFromStorage(temporaryPassword)
  }

  function setAdminFlag(admin: boolean) {
    if (admin) {
      userRole.value = Role.ROLE_ADMIN
      if (currentUser.value) {
        currentUser.value.role = Role.ROLE_ADMIN
      }
    } else if (userRole.value === Role.ROLE_ADMIN) {
      userRole.value = null
    }
  }

  async function loadCurrentUser() {
    return syncFromStorage()
  }

  function logout() {
    currentUser.value = null
    userRole.value = null
    tokenExp.value = null
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    token.value = null
  }

  syncFromStorage()

  return {
    currentUser,
    token,
    userRole,
    isLoggedIn,
    isAdmin,
    hasRoleClaim,
    hasRole,
    hasAnyRole,
    canManageUsers,
    canCreateOrder,
    canEditOrder,
    canDeleteOrder,
    canConfirmOrder,
    canCancelOrder,
    canSendOrder,
    ensureAuthFresh,
    setAuth,
    setAdminFlag,
    loadCurrentUser,
    logout,
  }
})
