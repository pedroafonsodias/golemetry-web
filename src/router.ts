import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import MatchesView from '@/views/MatchesView.vue'
import MatchView from '@/views/MatchView.vue'
import Top5View from '@/views/Top5View.vue'
import AiView from '@/views/AiView.vue'
import BetsView from '@/views/BetsView.vue'
import RobotView from '@/views/RobotView.vue'
import SettingsView from '@/views/SettingsView.vue'
import AuthCallbackView from '@/views/AuthCallbackView.vue'
import NotFoundView from '@/views/NotFoundView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/matches', name: 'matches', component: MatchesView },
    { path: '/match/:id', name: 'match', component: MatchView },
    { path: '/top5', name: 'top5', component: Top5View },
    { path: '/ai', name: 'ai', component: AiView },
    { path: '/bets', name: 'bets', component: BetsView },
    { path: '/robot', name: 'robot', component: RobotView },
    { path: '/settings', name: 'settings', component: SettingsView },
  { path: '/auth/callback', name: 'auth-callback', component: AuthCallbackView },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

export default router
