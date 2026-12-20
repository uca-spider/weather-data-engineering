package ratelimit

import (
	"testing"
	"time"
)

func TestAllowBurstThenDeny(t *testing.T) {
	l := New(60, 3)
	for i := 0; i < 3; i++ {
		if ok, _ := l.Allow("1.2.3.4"); !ok {
			t.Fatalf("request %d denied within burst", i+1)
		}
	}
	ok, retry := l.Allow("1.2.3.4")
	if ok {
		t.Fatal("request above burst allowed")
	}
	if retry <= 0 || retry > 2*time.Second {
		t.Fatalf("retry after = %v", retry)
	}
	// A different key has its own bucket.
	if ok, _ := l.Allow("5.6.7.8"); !ok {
		t.Fatal("other key denied")
	}
}

func TestAllowRefills(t *testing.T) {
	l := New(60, 1) // one token per second
	now := time.Unix(1000, 0)
	l.now = func() time.Time { return now }
	l.lastCleanup = now

	if ok, _ := l.Allow("k"); !ok {
		t.Fatal("first request denied")
	}
	if ok, _ := l.Allow("k"); ok {
		t.Fatal("second immediate request allowed")
	}

	now = now.Add(time.Second)
	if ok, _ := l.Allow("k"); !ok {
		t.Fatal("request after refill denied")
	}
}

func TestNilLimiterAllows(t *testing.T) {
	var l *Limiter
	if ok, retry := l.Allow("k"); !ok || retry != 0 {
		t.Fatalf("nil limiter = (%v, %v)", ok, retry)
	}
}

func TestMaxBucketsBounded(t *testing.T) {
	l := New(60, 1)
	l.maxBuckets = 2
	now := time.Unix(1000, 0)
	l.now = func() time.Time { return now }
	l.lastCleanup = now

	for _, key := range []string{"a", "b", "c", "d"} {
		now = now.Add(time.Millisecond)
		l.Allow(key)
	}
	if len(l.buckets) > 2 {
		t.Fatalf("buckets = %d, want <= 2", len(l.buckets))
	}
}
