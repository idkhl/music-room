import React from 'react';
import { createBox, createText, useTheme } from '@shopify/restyle';
import { TouchableOpacity } from 'react-native';
import { Theme } from './theme';

// 1. Composants de base
export const Box = createBox<Theme>();
export const Text = createText<Theme>();

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
}

export const Button = ({ label, onPress, variant = 'primary' }: ButtonProps) => {
  const theme = useTheme<Theme>();
  const isPrimary = variant === 'primary';

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
      <Box 
        backgroundColor={isPrimary ? 'primary' : 'surfaceHighlight'}
        paddingVertical="m"
        paddingHorizontal="xl"
        borderRadius="round"
        alignItems="center"
        justifyContent="center"
      >
        <Text 
          variant="title" 
          color={isPrimary ? 'textMain' : 'secondary'}
          fontSize={16}
        >
          {label}
        </Text>
      </Box>
    </TouchableOpacity>
  );
};

// 3. Carte de Playlist (La star de l'app)
interface PlaylistCardProps {
  title: string;
  creator: string;
  tag: string;
}

export const PlaylistCard = ({ title, creator, tag }: PlaylistCardProps) => {
  return (
    <Box 
      backgroundColor="surfaceBackground" 
      padding="m" 
      borderRadius="l" 
      marginBottom="m"
    >
      {/* Simulation d'une cover avec un dégradé ou une image */}
      <Box 
        height={150} 
        backgroundColor="surfaceHighlight" 
        borderRadius="m" 
        marginBottom="m"
        justifyContent="flex-end"
        padding="s"
      >
        {/* Petit badge de tag (ex: "Rap", "Chill") */}
        <Box backgroundColor="secondary" alignSelf="flex-start" paddingHorizontal="s" paddingVertical="xs" borderRadius="round">
            <Text variant="tag">{tag}</Text>
        </Box>
      </Box>

      {/* Informations */}
      <Text variant="title" marginBottom="xs">{title}</Text>
      <Text variant="body">par {creator}</Text>
    </Box>
  );
};