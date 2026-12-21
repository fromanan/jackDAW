// Iterative DFS uses retained buffers and O((V + E) log V) time for ordered lookups.

use alloc::vec::Vec;
use crate::graph::Graph;

const WHITE: u8 = 0; // unvisited
const GRAY: u8 = 1; // on the current DFS path
const BLACK: u8 = 2; // sorted

pub struct TopologicalSort<V: Ord + Copy> {
    sorted: Vec<V>,
    has_loops: bool,
    states: Vec<(V, u8)>, // sorted by vertex for binary search
    stack: Vec<(usize, usize)> // DFS frames: (state index, next predecessor index)
}

impl<V: Ord + Copy> TopologicalSort<V> {
    pub fn new() -> Self {
        Self {sorted: Vec::new(), has_loops: false, states: Vec::new(), stack: Vec::new()}
    }

    /// Pre-size the retained buffers for `vertices` nodes. Called where allocation is allowed (processor
    /// registration during reconcile), so a later `update` inside render never grows them.
    pub fn reserve(&mut self, vertices: usize) {
        self.sorted.reserve(vertices.saturating_sub(self.sorted.len()));
        self.states.reserve(vertices.saturating_sub(self.states.len()));
        self.stack.reserve(vertices.saturating_sub(self.stack.len()));
    }

    /// Recompute the order for `graph`. Must run again after any vertex/edge change. Allocation-free
    /// once `reserve` covered the vertex count (each vertex enters `stack`/`sorted` exactly once).
    pub fn update(&mut self, graph: &Graph<V>) {
        self.sorted.clear();
        self.has_loops = false;
        self.states.clear();
        self.stack.clear();
        self.states.extend(graph.ordered_keys().map(|vertex| (vertex, WHITE)));
        for &vertex in graph.vertices() {
            if let Some(index) = self.index(vertex) {
                if self.states[index].1 == WHITE {
                    self.dfs(graph, index);
                }
            }
        }
    }

    /// The vertices in dependency order (sources before consumers), valid after `update`.
    pub fn sorted(&self) -> &[V] {
        &self.sorted
    }

    pub fn has_loops(&self) -> bool {
        self.has_loops
    }

    fn index(&self, vertex: V) -> Option<usize> {
        self.states.binary_search_by_key(&vertex, |entry| entry.0).ok()
    }

    fn dfs(&mut self, graph: &Graph<V>, root: usize) {
        self.states[root].1 = GRAY;
        self.stack.push((root, 0));
        while let Some((index, next)) = self.stack.last_mut() {
            let vertex = self.states[*index].0;
            if let Some(&source) = graph.get_predecessors(vertex).get(*next) {
                *next += 1;
                let Some(predecessor) = self.index(source) else {continue};
                match self.states[predecessor].1 {
                    WHITE => {
                        self.states[predecessor].1 = GRAY;
                        self.stack.push((predecessor, 0));
                    }
                    GRAY => self.has_loops = true,
                    _ => {}
                }
            } else {
                self.states[*index].1 = BLACK;
                self.stack.pop();
                self.sorted.push(vertex);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reserved_buffers_cover_deep_cycles_and_repeated_updates() {
        let mut graph = Graph::new();
        let mut sort = TopologicalSort::new();
        let count = 8192;
        for vertex in (0..count).rev() {
            graph.add_vertex(vertex);
        }
        for vertex in 1..count {
            graph.add_edge(vertex - 1, vertex);
        }
        sort.reserve(count);
        let capacities = |sort: &TopologicalSort<usize>| (sort.sorted.capacity(), sort.states.capacity(), sort.stack.capacity());
        let reserved = capacities(&sort);
        graph.add_edge(count - 1, 0);
        sort.update(&graph);
        assert!(sort.has_loops());
        assert_eq!(capacities(&sort), reserved);
        graph.remove_edge(count - 1, 0);
        sort.update(&graph);
        assert!(!sort.has_loops());
        assert!(sort.sorted().iter().copied().eq(0..count));
        assert_eq!(capacities(&sort), reserved);
    }
}

impl<V: Ord + Copy> Default for TopologicalSort<V> {
    fn default() -> Self {
        Self::new()
    }
}
