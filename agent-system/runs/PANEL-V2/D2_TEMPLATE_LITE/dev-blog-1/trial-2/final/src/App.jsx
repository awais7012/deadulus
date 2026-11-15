import React, { useState } from 'react';
import { Container, Section, Stack, Grid, Card, Button, Badge, SearchInput, Tabs, EmptyState, Avatar, Divider } from '@/components/ui';
import posts from './data';

const App = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPost, setSelectedPost] = useState(null);

  const filteredPosts = posts.filter(post => {
    return post.title.toLowerCase().includes(searchTerm.toLowerCase()) &&
      (selectedCategory === 'All' || post.category === selectedCategory);
  });

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
  };

  const handleCategoryChange = (event) => {
    setSelectedCategory(event.target.value);
  };

  const handlePostClick = (id) => {
    setSelectedPost(posts.find(post => post.id === id));
  };

  const handleBackClick = () => {
    setSelectedPost(null);
  };

  return (
    <Container width="lg">
      <Section size="normal" subtitle="Posts: {filteredPosts.length}" id="posts">
        <Stack gap={4}>
          <SearchInput value={searchTerm} onChange={handleSearchChange} />
          <Tabs tabs={['All', 'Engineering', 'Design', 'Research']} value={selectedCategory} onChange={handleCategoryChange} />
          {filteredPosts.length > 0 ? (
            <Grid min={16} gap={6}>
              {filteredPosts.map(post => (
                <Card key={post.id} variant="default" actions={<Button variant="primary" onClick={() => handlePostClick(post.id)}>Read More</Button>} footer={<Badge variant="neutral">{post.category}</Badge>}>
                  <h2>{post.title}</h2>
                  <p>{post.date} by {post.author}</p>
                  <p>{post.excerpt}</p>
                </Card>
              ))}
            </Grid>
          ) : (
            <EmptyState title="No posts match" action={<Button variant="primary" onClick={() => setSelectedCategory('All')}>Show All Posts</Button>} />
          )}
        </Stack>
      </Section>
      {selectedPost && (
        <Section size="normal" id="post">
          <Stack gap={4}>
            <Button variant="primary" onClick={handleBackClick}>Back</Button>
            <h1>{selectedPost.title}</h1>
            <p>{selectedPost.date} by {selectedPost.author}</p>
            <p>{selectedPost.body}</p>
          </Stack>
        </Section>
      )}
    </Container>
  );
};

export default App;
