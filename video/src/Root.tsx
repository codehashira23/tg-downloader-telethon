import { Composition } from 'remotion';
import { ShelflinePromo } from './ShelflinePromo';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ShelflinePromo"
        component={ShelflinePromo}
        durationInFrames={660}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
