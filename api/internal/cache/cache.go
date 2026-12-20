// Package cache provides a tiny in-memory TTL cache for BigQuery results.
package cache

import (
	"sync"
	"time"
)

const defaultMaxEntries = 256

type entry struct {
	value   any
	expires time.Time
}

type Cache struct {
	mu         sync.RWMutex
	items      map[string]entry
	ttl        time.Duration
	maxEntries int
}

func New(ttl time.Duration) *Cache {
	return &Cache{items: make(map[string]entry), ttl: ttl, maxEntries: defaultMaxEntries}
}

// GetOrLoad returns a cached value for key, or calls load and stores the result
// for the configured TTL. Errors are never cached. The cache size is bounded so
// attacker-controlled query parameters cannot grow memory without limit.
func GetOrLoad[T any](c *Cache, key string, load func() (T, error)) (T, error) {
	var zero T
	if c != nil {
		c.mu.RLock()
		e, ok := c.items[key]
		c.mu.RUnlock()
		if ok && time.Now().Before(e.expires) {
			if v, ok := e.value.(T); ok {
				return v, nil
			}
		}
	}

	v, err := load()
	if err != nil {
		return zero, err
	}

	if c != nil {
		now := time.Now()
		c.mu.Lock()
		if _, exists := c.items[key]; !exists && c.maxEntries > 0 && len(c.items) >= c.maxEntries {
			c.evictLocked(now)
		}
		c.items[key] = entry{value: v, expires: now.Add(c.ttl)}
		c.mu.Unlock()
	}
	return v, nil
}

// evictLocked removes expired entries first, then the entry closest to expiry
// until there is room for a new key.
func (c *Cache) evictLocked(now time.Time) {
	for key, e := range c.items {
		if !now.Before(e.expires) {
			delete(c.items, key)
		}
	}
	for c.maxEntries > 0 && len(c.items) >= c.maxEntries {
		var oldestKey string
		var oldest time.Time
		for key, e := range c.items {
			if oldest.IsZero() || e.expires.Before(oldest) {
				oldestKey = key
				oldest = e.expires
			}
		}
		if oldestKey == "" {
			break
		}
		delete(c.items, oldestKey)
	}
}
