// Package ratelimit provides a small in-memory token-bucket limiter keyed by
// client (for example the client IP address). Each Cloud Run instance keeps its
// own buckets, so the effective limit scales with the number of instances.
package ratelimit

import (
	"sync"
	"time"
)

const defaultMaxBuckets = 10000

type bucket struct {
	tokens float64
	last   time.Time
}

type Limiter struct {
	mu          sync.Mutex
	buckets     map[string]*bucket
	rate        float64 // tokens per second
	burst       float64
	maxBuckets  int
	now         func() time.Time
	lastCleanup time.Time
}

// New creates a limiter that allows requestsPerMinute requests per key on
// average with the given burst size. It returns nil when requestsPerMinute is
// not positive, which disables limiting.
func New(requestsPerMinute, burst int) *Limiter {
	if requestsPerMinute <= 0 {
		return nil
	}
	if burst < 1 {
		burst = 1
	}
	now := time.Now
	return &Limiter{
		buckets:     make(map[string]*bucket),
		rate:        float64(requestsPerMinute) / 60,
		burst:       float64(burst),
		maxBuckets:  defaultMaxBuckets,
		now:         now,
		lastCleanup: now(),
	}
}

// Allow reports whether a request for key is allowed and, when denied, how
// long the caller should wait before retrying.
func (l *Limiter) Allow(key string) (bool, time.Duration) {
	if l == nil {
		return true, 0
	}

	l.mu.Lock()
	defer l.mu.Unlock()

	now := l.now()
	if now.Sub(l.lastCleanup) >= l.fullRefill() {
		l.cleanupLocked(now)
		l.lastCleanup = now
	}

	b, ok := l.buckets[key]
	if !ok {
		if len(l.buckets) >= l.maxBuckets {
			l.cleanupLocked(now)
		}
		if len(l.buckets) >= l.maxBuckets {
			l.evictOldestLocked()
		}
		b = &bucket{tokens: l.burst, last: now}
		l.buckets[key] = b
	} else if elapsed := now.Sub(b.last).Seconds(); elapsed > 0 {
		b.tokens += elapsed * l.rate
		if b.tokens > l.burst {
			b.tokens = l.burst
		}
		b.last = now
	}

	if b.tokens >= 1 {
		b.tokens--
		return true, 0
	}

	wait := time.Duration((1 - b.tokens) / l.rate * float64(time.Second))
	if wait < time.Second {
		wait = time.Second
	}
	return false, wait
}

func (l *Limiter) fullRefill() time.Duration {
	d := time.Duration(l.burst / l.rate * float64(time.Second))
	if d < time.Second {
		return time.Second
	}
	return d
}

// cleanupLocked drops buckets that have been idle long enough to be fully
// refilled, which is equivalent to starting a fresh bucket.
func (l *Limiter) cleanupLocked(now time.Time) {
	idle := l.fullRefill()
	for key, b := range l.buckets {
		if now.Sub(b.last) >= idle {
			delete(l.buckets, key)
		}
	}
}

func (l *Limiter) evictOldestLocked() {
	var oldestKey string
	var oldest time.Time
	for key, b := range l.buckets {
		if oldest.IsZero() || b.last.Before(oldest) {
			oldestKey = key
			oldest = b.last
		}
	}
	if oldestKey != "" {
		delete(l.buckets, oldestKey)
	}
}
