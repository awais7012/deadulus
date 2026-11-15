import React, { useState } from 'react';
import { Container, Section, Stack, Grid, Card, Button, Badge, SearchInput, Tabs, EmptyState, Avatar, Divider } from '@/components/ui';
import posts from './data';

const App = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPost, setSelectedPost] = useState(null);

  const filteredPosts = posts.filter(post => {
    const matchesSearch = post.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || post.category === selectedCategory;
    return matchesSearch && matchesCategory;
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
      <Section size="normal" id="header">
        <h1>My Blog</h1>
        <p>Posts: {filteredPosts.length}</p>
      </Section>

      <Section size="normal" id="search">
        <Stack gap={4}>
          <SearchInput value={searchTerm} onChange={handleSearchChange} />
          <Tabs tabs={['All', 'Engineering', 'Design', 'Research']} value={selectedCategory} onChange={handleCategoryChange} />
        </Stack>
      </Section>

      <Section size="normal" id="posts">
        {selectedPost ? (
          <Stack gap={4}>
            <Button variant="secondary" onClick={handleBackClick}>
              Back
            </Button>
            <h2>{selectedPost.title}</h2>
            <p>{selectedPost.date}</p>
            <p>{selectedPost.author}</p>
            <p>{selectedPost.body}</p>
          </Stack>
        ) : (
          <Grid min={16} gap={6}>
            {filteredPosts.map(post => (
              <Card key={post.id} variant="default" onClick={() => handlePostClick(post.id)}>
                <h3>{post.title}</h3>
                <p>{post.date}</p>
                <p>{post.author}</p>
                <p>{post.excerpt}</p>
                <Badge variant="neutral">{post.category}</Badge>
              </Card>
            ))}
          </Grid>
        )}
      </Section>

      {filteredPosts.length === 0 && (
        <EmptyState title="No posts match" action={<Button variant="primary">Clear filters</Button>} />
      )}
    </Container>
  );
};

export default App;
