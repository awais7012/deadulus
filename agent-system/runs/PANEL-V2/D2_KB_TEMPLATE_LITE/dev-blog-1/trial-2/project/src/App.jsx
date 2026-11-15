import React, { useState } from 'react';
import { posts } from './data';
import { Container, Section, Stack, Grid, Card, Button, SearchInput, Tabs, EmptyState, Badge } from '@/components/ui';

const App = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [postId, setPostId] = useState(null);

  const visiblePosts = posts
    .filter(p => category === 'All' || p.category === category)
    .filter(p => p.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      if (sortKey === 'date') {
        return sortDir === 'desc' ? new Date(b.date) - new Date(a.date) : new Date(a.date) - new Date(b.date);
      }
      return sortDir === 'desc' ? b[sortKey].localeCompare(a[sortKey]) : a[sortKey].localeCompare(b[sortKey]);
    })
    .slice((page - 1) * 6, page * 6);

  const handlePostClick = (id) => {
    setPostId(id);
  };

  const handleBackClick = () => {
    setPostId(null);
  };

  const handleSearchChange = (e) => {
    setQuery(e.target.value);
    setPage(1);
  };

  const handleCategoryChange = (e) => {
    setCategory(e.target.value);
    setPage(1);
  };

  const handleSortChange = (key, dir) => {
    setSortKey(key);
    setSortDir(dir);
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
  };

  return (
    <Container width="lg">
      <Section size="normal" id="blog-header">
        <h1>My Blog</h1>
        <p>Posts: {posts.length}</p>
      </Section>
      <Section size="normal" id="blog-controls">
        <Stack gap={4}>
          <SearchInput value={query} onChange={handleSearchChange} />
          <Tabs tabs={['All', 'Engineering', 'Design', 'Research']} value={category} onChange={handleCategoryChange} />
          <Button variant="primary" onClick={() => handleSortChange('date', 'desc')}>Newest</Button>
          <Button variant="primary" onClick={() => handleSortChange('date', 'asc')}>Oldest</Button>
        </Stack>
      </Section>
      <Section size="normal" id="blog-posts">
        {postId ? (
          <PostView postId={postId} onBack={handleBackClick} />
        ) : (
          <Grid min={16} gap={6}>
            {visiblePosts.length > 0 ? (
              visiblePosts.map(post => (
                <Card key={post.id} variant="default" actions={[
                  <Button key="read" onClick={() => handlePostClick(post.id)}>Read More</Button>
                ]}>
                  <h2>{post.title}</h2>
                  <p>{post.date}</p>
                  <p>{post.author}</p>
                  <p>{post.excerpt}</p>
                  <Badge variant="neutral">{post.category}</Badge>
                </Card>
              ))
            ) : (
              <EmptyState title="No posts match" action={<Button icon="plus">New post</Button>} />
            )}
          </Grid>
        )}
      </Section>
      {postId && (
        <Section size="normal" id="blog-pagination">
          <Stack gap={4}>
            <Button variant="secondary" onClick={() => handlePageChange(page - 1)} disabled={page === 1}>Previous</Button>
            <Button variant="secondary" onClick={() => handlePageChange(page + 1)} disabled={page * 6 >= visiblePosts.length}>Next</Button>
          </Stack>
        </Section>
      )}
    </Container>
  );
};

const PostView = ({ postId, onBack }) => {
  const post = posts.find(p => p.id === postId);
  return (
    <Stack gap={4}>
      <Button variant="secondary" onClick={onBack}>Back</Button>
      <h1>{post.title}</h1>
      <p>{post.date}</p>
      <p>{post.author}</p>
      <p>{post.body}</p>
    </Stack>
  );
};

export default App;
