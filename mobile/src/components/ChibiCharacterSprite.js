import React from 'react';
import { Image } from 'react-native';

const CHIBI_ASSETS = {
  male: {
    idle: require('../../assets/focus-fishing/characters/male/idle.png'),
    walk: require('../../assets/focus-fishing/characters/male/walk.png'),
    wait: require('../../assets/focus-fishing/characters/male/wait.png'),
    catch: require('../../assets/focus-fishing/characters/male/catch.png')
  },
  female: {
    idle: require('../../assets/focus-fishing/characters/female/idle.png'),
    walk: require('../../assets/focus-fishing/characters/female/walk.png'),
    wait: require('../../assets/focus-fishing/characters/female/wait.png'),
    catch: require('../../assets/focus-fishing/characters/female/catch.png')
  }
};

export default function ChibiCharacterSprite({
  gender = 'female',
  state = 'idle',
  size = 56,
  flipX = false,
  style
}) {
  const safeGender = gender === 'male' ? 'male' : 'female';
  const group = CHIBI_ASSETS[safeGender];
  const source = group[state] || group.idle;

  return (
    <Image
      source={source}
      resizeMode="contain"
      style={[
        {
          width: size,
          height: size,
          transform: flipX ? [{ scaleX: -1 }] : undefined
        },
        style
      ]}
    />
  );
}
