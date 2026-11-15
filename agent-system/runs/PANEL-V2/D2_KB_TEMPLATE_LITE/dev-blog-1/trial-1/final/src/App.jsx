import React, { useState } from 'react';
import { Container, Section, Stack, Grid, Card, Button, SearchInput, Tabs, EmptyState, Badge } from '@/components/ui';
import posts from './data';

const App = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  const filteredPosts = posts.filter(post => 
    post.title.toLowerCase().includes(query.toLowerCase()) &&
    (category === 'All' || post.category === category)
  );

  const sortedPosts = filteredPosts.sort((a, b) => {
    if (a[sortKey] < b[sortKey]) return sortDir === 'asc' ? -1 : 1;
    if (a[sortKey] > b[sortKey]) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const visiblePosts = sortedPosts.slice((page - 1) * 6, page * 6);

  const handleSearch = (e) => {
    setQuery(e.target.value);
  };

  const handleCategoryChange = (e) => {
    setCategory(e.target.value);
  };

  const handleSortChange = (key, dir) => {
    setSortKey(key);
    setSortDir(dir);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
  };

  const handlePostClick = (id) => {
    window.location.hash = `#${id}`;
  };

  const handleBackClick = () => {
    window.location.hash = '';
  };

  const post = window.location.hash ? posts.find(p => p.id === parseInt(window.location.hash.slice(1))) : null;

  return (
    <Container width="lg">
      <Section size="normal" id="blog-header">
        <h1>My Blog</h1>
        <p>Posts: {posts.length}</p>
      </Section>

      {post ? (
        <Section size="normal" id="post-view">
          <Button variant="secondary" onClick={handleBackClick}>Back</Button>
          <h2>{post.title}</h2>
          <p>{post.author} - {post.date}</p>
          <p>{post.body}</p>
        </Section>
      ) : (
        <Section size="normal" id="post-list">
          <Stack gap={4}>
            <SearchInput value={query} onChange={handleSearch} />
            <Tabs tabs={['All', 'Engineering', 'Design', 'Research']} value={category} onChange={handleCategoryChange} />
            <Grid min={16} gap={6}>
              {visiblePosts.map(post => (
                <Card key={post.id} variant="default" onClick={() => handlePostClick(post.id)}>
                  <h3>{post.title}</h3>
                  <p>{post.date}</p>
                  <p>{post.author}</p>
                  <p>{post.excerpt}</p>
                  <Badge variant="neutral">{post.category}</Badge>
                </Card>
              ))}
            </Grid>
          </Stack>
        </Section>
      )}
    </Container>
  );
};

export default App;
