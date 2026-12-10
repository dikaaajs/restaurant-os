import { useDashboardQuery } from '../../services/api'
import { formatCurrency } from '../../lib/format'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  MoreHorizontal,
  ShoppingBag,
  Wallet,
  ReceiptText,
  UsersRound,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type WeeklySale = { date: string; sales: number }
type PopularItem = { name: string; category: string; sold: number; revenue: number }

function Metric({
  title,
  value,
  icon: Icon,
  note,
}: {
  title: string
  value: string
  icon: typeof Wallet
  note: string
}) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className="metric-icon"><Icon size={18} /></div>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-foot"><span>{note}</span></div>
    </article>
  )
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 11) return 'Good morning'
  if (hour < 15) return 'Good afternoon'
  if (hour < 19) return 'Good evening'
  return 'Good night'
}

function getItemStyle(category: string) {
  const value = category.toLowerCase()
  if (value.includes('beverage') || value.includes('drink')) return { emoji: '🥤', color: 'food-matcha' }
  if (value.includes('dessert')) return { emoji: '🍰', color: 'food-orange' }
  if (value.includes('appetizer') || value.includes('starter')) return { emoji: '🥗', color: 'food-green' }
  return { emoji: '🍽️', color: 'food-orange' }
}

export function OverviewPage() {
  const { data: summary, isLoading, isError } = useDashboardQuery()
  const weeklySales: WeeklySale[] = summary?.weeklySales ?? []
  const popularItems: PopularItem[] = summary?.popularItems ?? []
  const revenueChange = summary?.revenueChangePercent
  const today = new Date()

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            {today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase()}
          </p>
          <h1>{getGreeting()} <span>✦</span></h1>
          <p className="page-subtitle">Here's what's happening at your restaurant today.</p>
        </div>
        <div className="date-filter">
          <CalendarDays size={16} />
          Last 7 days
          <ChevronDown size={15} />
        </div>
      </div>

      {isError && <p role="alert" className="page-subtitle">Unable to load dashboard data. Please refresh the page.</p>}

      <section className="metrics-grid">
        <Metric title="Total revenue" value={summary ? formatCurrency(summary.revenue) : '—'} icon={Wallet} note="completed orders · all time" />
        <Metric title="Total orders" value={summary ? String(summary.orders) : '—'} icon={ShoppingBag} note="all orders" />
        <Metric title="Menu items" value={summary ? String(summary.menuItems) : '—'} icon={ReceiptText} note="menu catalog" />
        <Metric title="Low stock items" value={summary ? String(summary.lowStock) : '—'} icon={UsersRound} note="out of stock" />
      </section>

      <section className="dashboard-grid">
        <article className="panel sales-panel">
          <div className="panel-heading">
            <div>
              <h2>Sales overview</h2>
              <p>Completed-order revenue over the last seven days.</p>
            </div>
            <button className="more-button" aria-label="Sales overview"><MoreHorizontal size={19} /></button>
          </div>
          <div className="sales-summary">
            <strong>{summary ? formatCurrency(summary.weeklyRevenue ?? 0) : '—'}</strong>
            {typeof revenueChange === 'number' && (
              <span className={revenueChange >= 0 ? 'trend-positive' : 'trend-negative'}>
                <ArrowUpRight size={14} />{Math.abs(revenueChange)}%
              </span>
            )}
            <small>last 7 days{typeof revenueChange === 'number' ? ' vs. previous 7 days' : ''}</small>
          </div>
          <div className="chart-wrap">
            {isLoading ? <p className="page-subtitle">Loading sales…</p> : weeklySales.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklySales} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e58b55" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#e58b55" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#edf0f2" />
                  <XAxis dataKey="date" tickFormatter={(value) => new Date(value + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' })} axisLine={false} tickLine={false} tick={{ fill: '#929aa3', fontSize: 12 }} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#929aa3', fontSize: 11 }} tickFormatter={(value) => formatCurrency(value)} />
                  <Tooltip labelFormatter={(value) => new Date(String(value) + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} formatter={(value) => [formatCurrency(Number(value)), 'Revenue']} />
                  <Area type="monotone" dataKey="sales" stroke="#d97745" strokeWidth={2.5} fill="url(#salesFill)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : <p className="page-subtitle">No completed sales in the last seven days.</p>}
          </div>
        </article>

        <article className="panel popular-panel">
          <div className="panel-heading">
            <div><h2>Popular items</h2><p>Best sellers from completed orders this week.</p></div>
          </div>
          <div className="popular-list">
            {popularItems.map((item) => {
              const style = getItemStyle(item.category)
              return (
                <div className="popular-item" key={item.name}>
                  <div className={'food-thumb ' + style.color}>{style.emoji}</div>
                  <div className="popular-info">
                    <strong>{item.name}</strong>
                    <small>{item.category} · {item.sold} sold</small>
                  </div>
                  <strong className="popular-revenue">{formatCurrency(item.revenue)}</strong>
                </div>
              )
            })}
            {!isLoading && popularItems.length === 0 && <p className="page-subtitle">No popular items to show yet.</p>}
            {isLoading && <p className="page-subtitle">Loading popular items…</p>}
          </div>
          <div className="popular-footer"><span><i className="dot" />Top performing menu</span></div>
        </article>
      </section>

      <section className="panel orders-panel">
        <div className="panel-heading">
          <div><h2>Recent orders</h2><p>Keep track of your latest transactions.</p></div>
        </div>
        <div className="table-scroll">
          <table className="orders-table">
            <thead><tr><th>ORDER ID</th><th>CUSTOMER</th><th>TIME</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
            <tbody>
              {(summary?.recentOrders || []).map((order: any) => (
                <tr key={order.id}>
                  <td className="order-id">{order.orderNumber}</td>
                  <td><div className="customer-cell"><span className="customer-avatar">{String(order.customerName).slice(0, 2).toUpperCase()}</span><div><strong>{order.customerName}</strong><small>Restaurant order</small></div></div></td>
                  <td className="muted-cell">{new Date(order.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                  <td className="amount-cell">{formatCurrency(order.total)}</td>
                  <td><span className={'status-pill ' + String(order.status).toLowerCase()}>{order.status}</span></td>
                </tr>
              ))}
              {!isLoading && (summary?.recentOrders?.length ?? 0) === 0 && <tr><td colSpan={5}>No orders yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="page-footer">© {today.getFullYear()} RestaurantOS <span>Made for better restaurant operations.</span></footer>
    </>
  )
}
