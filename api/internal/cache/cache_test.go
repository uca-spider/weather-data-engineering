package cache

import (
	"testing"
	"time"
)

func TestGetOrLoadCaches(t *testing.T) {
	c := New(time.Minute)
	calls := 0
	load := func() (int, error) {
		calls++
		return 42, nil
	}
	for i := 0; i < 3; i++ {
		v, err := GetOrLoad(c, "k", load)
		if err != nil || v != 42 {
			t.Fatalf("got (%v, %v)", v, err)
		}
	}
	if calls != 1 {
		t.Fatalf("load called %d times, want 1", calls)
	}
}

func TestEvictsOldestWhenFull(t *testing.T) {
	c := New(time.Minute)
	c.maxEntries = 2
	load := func(v int) func() (int, error) {
		return func() (int, error) { return v, nil }
	}
	for _, key := range []string{"a", "b"} {
		if _, err := GetOrLoad(c, key, load(1)); err != nil {
			t.Fatal(err)
		}
	}
	// Force distinct insertion timestamps so eviction order is deterministic.
	c.mu.Lock()
	c.items["a"] = entry{value: 1, expires: time.Now().Add(time.Minute)}
	c.items["b"] = entry{value: 2, expires: time.Now().Add(2 * time.Minute)}
	c.mu.Unlock()

	if _, err := GetOrLoad(c, "c", load(3)); err != nil {
		t.Fatal(err)
	}
	c.mu.RLock()
	_, hasA := c.items["a"]
	_, hasC := c.items["c"]
	c.mu.RUnlock()
	if hasA || !hasC {
		t.Fatalf("hasA=%v hasC=%v, want a evicted and c present", hasA, hasC)
	}
}
