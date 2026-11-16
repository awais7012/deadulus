import React, { useState } from 'react';
import { Container, Section, Stack, Grid, Card, Button, SearchInput, Tabs, EmptyState, Badge } from '@/components/ui';
import posts from './data';

const App = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const filteredPosts = posts.filter(post => 
    post.title.toLowerCase().includes(query.toLowerCase()) &&
    (category === 'All' || post.category === category)
  );

  const visiblePosts = filteredPosts.slice((page - 1) * 6, page * 6);

  const handleSearch = (e) => {
    setQuery(e.target.value);
    setPage(1);
  };

  const handleCategoryChange = (e) => {
    setCategory(e.target.value);
    setPage(1);
  };

  const handleSort = (key, dir) => {
    setSortKey(key);
    setSortDir(dir);
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
  };

  const handleRetry = () => {
    setLoading(false);
    setError(null);
  };

  const renderPosts = () => {
    if (loading) {
      return <Skeleton lines={3} />;
    } else if (error) {
      return <ErrorState code="LOAD_FAILED" onRetry={handleRetry} />;
    } else if (visiblePosts.length === 0) {
      return <EmptyState title="No posts match" action={<Button icon="plus">New post</Button>} />;
    } else {
      return (
        <Grid min={16} gap={6}>
          {visiblePosts.map(post => (
            <Card key={post.id} variant="default" actions={
              <Button variant="primary" onClick={() => handlePostClick(post.id)}>Read More</Button>
            }>
              <h3>{post.title}</h3>
              <p>{post.date}</p>
              <p>{post.author}</p>
              <p>{post.excerpt}</p>
              <Badge variant="neutral">{post.category}</Badge>
            </Card>
          ))}
        </Grid>
      );
    }
  };

  const renderPost = (postId) => {
    const post = posts.find(p => p.id === postId);
    if (!post) {
      return <EmptyState title="Post not found" action={<Button icon="arrow-left" onClick={() => handleBackClick()}>Back</Button>} />;
    }
    return (
      <Stack gap={4}>
        <h1>{post.title}</h1>
        <p>{post.date}</p>
        <p>{post.author}</p>
        <p>{post.body}</p>
        <Button variant="primary" onClick={() => handleBackClick()}>Back</Button>
      </Stack>
    );
  };

  const handlePostClick = (postId) => {
    // Simulate navigation to post view
    window.location.hash = `#${postId}`;
  };

  const handleBackClick = () => {
    // Simulate navigation back to index
    window.location.hash = '';
  };

  return (
    <Container width="lg">
      <Section size="normal" subtitle="Posts: 6">
        <Stack gap={4}>
          <SearchInput value={query} onChange={handleSearch} />
          <Tabs tabs={['All', 'Engineering', 'Design', 'Research']} value={category} onChange={handleCategoryChange} />
        </Stack>
      </Section>
      <Section size="normal">
        {window.location.hash ? renderPost(window.location.hash.substring(1)) : renderPosts()}
      </Section>
    </Container>
  );
};

export default App;
