import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Bell, Bookmark, TrendingDown, TrendingUp } from 'lucide-react';
import type { Listing } from '../lib/types';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ListingCard } from '../components/ListingCard';
import { EmptyState } from '../components/EmptyState';
import { ListingGridSkeleton } from '../components/Skeletons';
import { formatPKR } from '../lib/format';

export function WatchlistPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get<{ items: Listing[]; unreadAlerts: number }>('/watchlist');
      setItems(res.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const handler = () => load();
    window.addEventListener('tf:watchlist-changed', handler);
    return () => window.removeEventListener('tf:watchlist-changed', handler);
  }, [load]);

  if (authLoading || (user && loading)) {
    return (
      <div className="container-x py-10">
        <div className="skeleton h-10 w-64" />
        <div className="mt-6">
          <ListingGridSkeleton count={3} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-x py-16">
        <EmptyState
          icon="saved"
          title="Sign in to build your watchlist"
          description="Save a listing and Trufynd will watch its price, seller and reports for you. Alerts appear here and on the alerts page."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to={`/login?next=${encodeURIComponent(location.pathname)}`} className="btn-primary">Sign in</Link>
              <Link to="/register" className="btn-outline">Create account</Link>
            </div>
          }
        />
      </div>
    );
  }

  const changed = items.filter((item) => item.priceChange);
  const drops = items.filter((item) => (item.priceChange?.amount || 0) < 0);

  return (
    <div className="container-x py-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow">
            <Bookmark size={12} /> Saved by you
          </span>
          <h1 className="display mt-2 text-4xl font-semibold leading-none sm:text-[46px]">Your watchlist</h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted">
            We check these listings whenever the source updates. Price changes, new reports and band changes show up
            in your alerts.
          </p>
        </div>
        <Link to="/alerts" className="btn-outline w-fit">
          <Bell size={15} /> View alerts
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 sm:max-w-xl sm:gap-3">
        <div className="rounded-2xl border border-line bg-cream p-4">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-muted">Saved</p>
          <p className="display mt-1 text-2xl font-semibold">{items.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-cream p-4">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-muted">Changed</p>
          <p className="display mt-1 text-2xl font-semibold">{changed.length}</p>
        </div>
        <div className="rounded-2xl border border-line bg-cream p-4">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-muted">Price drops</p>
          <p className="display mt-1 text-2xl font-semibold text-safe-deep">{drops.length}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon="saved"
            title="Nothing saved yet"
            description="Tap the bookmark on any listing to start tracking it. We will tell you when the price moves or a new report lands."
            action={<Link to="/search" className="btn-primary">Explore listings <ArrowRight size={15} /></Link>}
          />
        </div>
      ) : (
        <div className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((listing) => (
            <div key={listing.uid} className="relative">
              {listing.priceChange && (
                <div
                  className={`mb-2 flex items-center justify-between rounded-xl px-3 py-2 text-[10px] font-extrabold ${
                    listing.priceChange.amount < 0 ? 'bg-safe-soft text-safe-deep' : 'bg-caution-soft text-caution-deep'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {listing.priceChange.amount < 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
                    {listing.priceChange.amount < 0 ? 'Price dropped' : 'Price increased'} {Math.abs(listing.priceChange.percent)}%
                  </span>
                  <span>{formatPKR(listing.priceChange.from, { compact: true })} → {formatPKR(listing.priceChange.to, { compact: true })}</span>
                </div>
              )}
              <ListingCard listing={{ ...listing, saved: true }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
